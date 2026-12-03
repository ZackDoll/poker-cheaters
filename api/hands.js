import { BOARD_SIZE, isCardList } from './_lib/cards.js'
import { wasBluff } from './_lib/bluffRule.js'
import { sql } from './_lib/db.js'
import { HttpError, idFrom, isUuid, route } from './_lib/http.js'
import { ME, cents, payOut, replay } from './_lib/table.js'
import { handActions, loadHand, opponentNames, ownedHand, ownedSession, tableActions } from './_lib/tracker.js'

const HOLE_CARDS = 2
const MAX_BOARD = BOARD_SIZE.river
const MAX_SEATS = 10
const MAX_BLIND = 1_000_000

function blind(value, label) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_BLIND) throw new HttpError(400, `Invalid ${label}`)
  return cents(value)
}

// Who is dealt in (clockwise), who has the button, and the blinds. 'me' is the user's own seat.
async function cleanSetup(userId, body) {
  const { seats, button, slots } = body
  if (!Array.isArray(seats) || seats.length < 2 || seats.length > MAX_SEATS) throw new HttpError(400, 'Seat between 2 and 10 players')
  if (new Set(seats).size !== seats.length) throw new HttpError(400, 'The same player is seated twice')
  // slots is where everyone sits, with null for an empty chair, so the table looks the same next hand.
  if (!Array.isArray(slots) || slots.length > MAX_SEATS || JSON.stringify(slots.filter((id) => id !== null)) !== JSON.stringify(seats)) {
    throw new HttpError(400, 'Invalid seats')
  }
  const names = await opponentNames(userId)
  if (!seats.every((id) => id === ME || names.has(id))) throw new HttpError(404, 'One of the seated players no longer exists')
  if (!seats.includes(button)) throw new HttpError(400, 'Choose who has the button')
  const smallBlind = blind(body.smallBlind, 'small blind')
  const bigBlind = blind(body.bigBlind, 'big blind')
  if (bigBlind === 0) throw new HttpError(400, 'Enter the big blind')
  if (smallBlind > bigBlind) throw new HttpError(400, 'The small blind can’t be more than the big blind')
  return { slots, seats, button, smallBlind, bigBlind, ante: blind(body.ante ?? 0, 'ante') }
}

const startsWith = (cards, prefix) => prefix.every((card, index) => cards[index] === card)

// The board follows the betting: deal the next street once the round is done, or take back a
// street nobody has acted on yet.
function assertBoardFollows(hand, table, rows, board) {
  if (hand.ended_at) throw new HttpError(409, 'This hand is finished')
  if (board.length > hand.board.length) {
    if (table.phase !== 'deal') throw new HttpError(409, 'Finish the betting on this street first')
    if (board.length !== BOARD_SIZE[table.nextStreet] || !startsWith(board, hand.board)) throw new HttpError(400, `Enter the ${table.nextStreet} next`)
    return
  }
  const used = Math.max(0, ...rows.map((row) => row.board.length))
  if (!startsWith(hand.board, board) || board.length < used) throw new HttpError(409, 'Undo the actions on this street first')
}

// winners holds one list of player ids per pot.
function cleanResult(hand, table, winners) {
  if (table.phase !== 'won' && table.phase !== 'showdown') throw new HttpError(409, 'This hand is still being played')
  const validFor = (ids, pot) =>
    Array.isArray(ids) && ids.length > 0 && new Set(ids).size === ids.length && ids.every((id) => pot.eligible.includes(id))
  if (!Array.isArray(winners) || winners.length !== table.pots.length || !table.pots.every((pot, index) => validFor(winners[index], pot))) {
    throw new HttpError(400, 'Choose who won each pot')
  }
  return payOut(hand.setup, table.pots, winners)
}

// The shown hands must be a { opponentId: [card, card] } object of this user's opponents.
function cleanShown(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new HttpError(400, 'Invalid shown hands')
  const shown = {}
  for (const [opponentId, cards] of Object.entries(value)) {
    if (!isUuid(opponentId)) throw new HttpError(400, 'Invalid opponent id')
    if (!Array.isArray(cards) || cards.length === 0) continue // An empty hand means "not shown".
    if (!isCardList(cards, HOLE_CARDS) || cards.length !== HOLE_CARDS) throw new HttpError(400, 'Enter both of an opponent’s cards')
    shown[opponentId] = cards
  }
  return shown
}

// A card can only be in one place: the board, the user's hand, or one opponent's hand.
function assertNoDuplicates(board, myCards, shown) {
  const all = [...board, ...myCards, ...Object.values(shown).flat()]
  if (new Set(all).size !== all.length) throw new HttpError(400, 'The same card is entered twice')
}

// Sets was_bluff on every judged bet from an opponent whose cards were shown. A bet that can't
// be scored (preflop, or no board at the time) stays unlabelled. Re-running after a correction
// replaces the old label, and removing a shown hand clears it.
async function labelActions(handId, shown) {
  const actions = await sql`
    select id, opponent_id, street, board from tracker_actions
    where hand_id = ${handId} and probability is not null
  `
  for (const action of actions) {
    const hole = shown[action.opponent_id]
    const label = hole ? wasBluff(hole, action.board, action.street) : null
    await sql`
      update tracker_actions
      set was_bluff = ${label}::boolean, labeled_at = case when ${label}::boolean is null then null else now() end
      where id = ${action.id}
    `
  }
}

export default route({
  // Starts the next hand: { sessionId, slots, seats, button, smallBlind, bigBlind, ante }.
  async POST({ user, body, res }) {
    const session = await ownedSession(user.id, idFrom(body.sessionId, 'session id'))
    if (session.ended_at) throw new HttpError(409, 'This session has ended')
    const setup = await cleanSetup(user.id, body)
    const open = await sql`select id from tracker_hands where session_id = ${session.id} and ended_at is null`
    if (open.length) throw new HttpError(409, 'Finish the current hand first. Reload to see it')
    const [row] = await sql`
      insert into tracker_hands (session_id, number, setup)
      select ${session.id}::uuid, coalesce(max(number), 0) + 1, ${JSON.stringify(setup)}::jsonb
      from tracker_hands where session_id = ${session.id}
      returning id
    `
    res.statusCode = 201
    return loadHand(user.id, row.id)
  },

  // Updates the board, your own cards, the hands shown at showdown, or finishes the hand.
  // { finish: true, winners } pays the pots; { finish: true } alone stops a hand with no result.
  // The shown hands are what label the bets.
  async PATCH({ user, query, body }) {
    const hand = await ownedHand(user.id, idFrom(query.id))
    const board = body.board === undefined ? hand.board : body.board
    const myCards = body.myCards === undefined ? hand.my_cards : body.myCards
    const shown = body.shown === undefined ? hand.shown : cleanShown(body.shown)

    if (!isCardList(board, MAX_BOARD) || ![0, 3, 4, 5].includes(board.length)) throw new HttpError(400, 'The board needs 0, 3, 4 or 5 cards')
    if (!isCardList(myCards, HOLE_CARDS)) throw new HttpError(400, 'Invalid cards for your hand')
    assertNoDuplicates(board, myCards, shown)
    if (body.shown !== undefined) {
      const ids = Object.keys(shown)
      if (ids.length) {
        const owned = await sql`select id from tracker_opponents where user_id = ${user.id}`
        if (!ids.every((id) => owned.some((o) => o.id === id))) throw new HttpError(404, 'Opponent not found')
      }
    }

    let result = hand.result
    if (hand.setup) {
      const boardChanged = JSON.stringify(board) !== JSON.stringify(hand.board)
      const paying = body.finish === true && body.winners !== undefined
      if (paying && hand.ended_at) throw new HttpError(409, 'This hand is finished')
      if (boardChanged || paying) {
        const rows = await handActions(hand.id)
        const table = replay(hand.setup, tableActions(rows), hand.board)
        if (boardChanged) assertBoardFollows(hand, table, rows, board)
        if (paying) result = cleanResult(hand, table, body.winners)
      }
    }

    await sql`
      update tracker_hands
      set board = ${JSON.stringify(board)}::jsonb,
          my_cards = ${JSON.stringify(myCards)}::jsonb,
          shown = ${JSON.stringify(shown)}::jsonb,
          result = ${result ? JSON.stringify(result) : null}::jsonb,
          ended_at = case when ${body.finish === true}::boolean then coalesce(ended_at, now()) else ended_at end
      where id = ${hand.id}
    `
    if (body.shown !== undefined) await labelActions(hand.id, shown)
    return loadHand(user.id, hand.id)
  },

  async DELETE({ user, query }) {
    const hand = await ownedHand(user.id, idFrom(query.id))
    await sql`delete from tracker_hands where id = ${hand.id}`
    return { ok: true }
  },
})
