import { sql } from './_lib/db.js'
import { HttpError, idFrom, route } from './_lib/http.js'
import { scoreBet } from './_lib/scoring.js'
import { ME, actionProblem, cents, positionOf, replay } from './_lib/table.js'
import { handActions, loadHand, ownedHand, ownedOpponent, tableActions } from './_lib/tracker.js'

const ACTIONS = ['fold', 'check', 'call', 'bet', 'raise']
const MAX_CHIPS = 1_000_000_000
const MAX_FACE_DEVIATIONS = 60

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)

function chips(value, label) {
  if (value === undefined || value === null || value === '') return 0
  if (!isNumber(value) || value < 0 || value > MAX_CHIPS) throw new HttpError(400, `Invalid ${label}`)
  return cents(value)
}

// The browser sends only derived scores. Anything malformed is dropped, not trusted.
function cleanFace(face) {
  if (!face || typeof face !== 'object') return null
  const { samples, trackedRatio, meanScore, deviations } = face
  if (!Number.isInteger(samples) || samples < 0 || samples > 100_000) return null
  if (!isNumber(trackedRatio) || trackedRatio < 0 || trackedRatio > 1) return null
  if (!isNumber(meanScore) || meanScore < 0 || meanScore > 10) return null
  if (!Array.isArray(deviations) || deviations.length > MAX_FACE_DEVIATIONS) return null
  const cleaned = deviations.filter(
    (d) => d && typeof d.name === 'string' && /^[A-Za-z]{1,40}$/.test(d.name) && isNumber(d.z) && Math.abs(d.z) < 100,
  )
  return { samples, trackedRatio, meanScore, deviations: cleaned.map((d) => ({ name: d.name, z: d.z })) }
}

export default route({
  // Logs what the player whose turn it is just did: { handId, playerId, action, amount, allIn, face }.
  // The street, pot, players left and position all come from replaying the hand. An opponent's
  // bets and raises get a bluff estimate; the user's own actions ('me') only move the pot.
  async POST({ user, body, res }) {
    const hand = await ownedHand(user.id, idFrom(body.handId, 'hand id'))
    const isMe = body.playerId === ME
    const opponent = isMe ? null : await ownedOpponent(user.id, idFrom(body.playerId, 'player id'))
    if (hand.ended_at) throw new HttpError(409, 'This hand is finished')
    if (!hand.setup) throw new HttpError(409, 'This hand was started before seats were tracked. End it and start a new one')
    if (!ACTIONS.includes(body.action)) throw new HttpError(400, 'Invalid action')

    const { action } = body
    const aggressive = action === 'bet' || action === 'raise'
    // For a bet or raise this is the street total they bet or raised to, not the extra on top,
    // and the pot is the pot before it. The training export makes the same assumption.
    const betSize = aggressive || action === 'call' ? chips(body.amount, 'amount') : 0
    const allIn = betSize > 0 && body.allIn === true

    const rows = await handActions(hand.id)
    const table = replay(hand.setup, tableActions(rows), hand.board)
    const playerId = isMe ? ME : opponent.id
    const problem = actionProblem(table, { playerId, action, amount: betSize, allIn })
    if (problem) throw new HttpError(409, problem)

    const { street, pot } = table
    const activePlayers = table.live.length
    const position = street === 'preflop' ? positionOf(hand.setup, playerId) : null
    const face = isMe ? null : cleanFace(body.face)
    let scored = { probability: null, reasons: [], tells: [], version: null }
    if (aggressive && !isMe) {
      // Their record from earlier hands only, so this hand's own showdown can't feed its read.
      const [history] = await sql`
        select count(*)::int as labeled, count(*) filter (where was_bluff)::int as bluffs
        from tracker_actions
        where opponent_id = ${opponent.id} and hand_id <> ${hand.id} and was_bluff is not null
      `
      scored = scoreBet(
        {
          street,
          action,
          board: hand.board,
          betSize,
          potSize: pot,
          activePlayers,
          position,
          priorActions: rows.filter((row) => row.opponent_id === opponent.id),
          myCards: hand.my_cards,
          history,
        },
        face,
      )
    }

    await sql`
      insert into tracker_actions
        (hand_id, session_id, opponent_id, street, action, bet_size, pot_size, active_players, position,
         all_in, board, face, probability, reasons, tells, score_version)
      values
        (${hand.id}, ${hand.session_id}, ${opponent?.id ?? null}, ${street}, ${action}, ${betSize}, ${pot},
         ${activePlayers}, ${position}, ${allIn}, ${JSON.stringify(hand.board)}::jsonb,
         ${face ? JSON.stringify(face) : null}::jsonb, ${scored.probability},
         ${JSON.stringify(scored.reasons)}::jsonb, ${JSON.stringify(scored.tells)}::jsonb, ${scored.version})
    `
    res.statusCode = 201
    return loadHand(user.id, hand.id)
  },

  // Takes back the last action of an open hand. Only the last one, because everything after an
  // earlier action depends on it.
  async DELETE({ user, query }) {
    const id = idFrom(query.id)
    const [action] = await sql`
      select a.hand_id, a.board from tracker_actions a
      join tracker_sessions s on s.id = a.session_id
      where a.id = ${id} and s.user_id = ${user.id}
    `
    if (!action) throw new HttpError(404, 'Action not found')
    const hand = await ownedHand(user.id, action.hand_id)
    if (hand.ended_at) throw new HttpError(409, 'This hand is finished')
    const rows = await handActions(hand.id)
    if (rows[rows.length - 1].id !== id) throw new HttpError(409, 'Only the last action can be undone')
    if (hand.board.length > action.board.length) throw new HttpError(409, 'Take back the newest board cards first')
    await sql`delete from tracker_actions where id = ${id}`
    return loadHand(user.id, hand.id)
  },
})
