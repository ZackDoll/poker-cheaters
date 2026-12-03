// The numbers behind the "Your stats" page: how the reads have held up, which signals pointed
// the right way, and how the user has played their own hands.
import { ME } from './table.js'
import { betStats } from './tracker.js'

// Reason descriptions carry the numbers of one bet, so signals are named by code instead.
const SIGNAL_LABELS = {
  overbet: 'Overbet',
  small_bet: 'Small bet',
  large_bet_on_dry_board: 'Large bet on a dry board',
  missed_flush_draw: 'Big river bet after a missed flush draw',
  log_bet_to_pot: 'Bet size compared with the pot',
  multiway_pot: 'Several players still in',
  late_position_raise: 'Late position raise',
  early_position_raise: 'Early position raise',
  barrel_count: 'Kept betting across streets',
  raise: 'Raise',
  sudden_aggression: 'Sudden aggression',
  consistent_aggression: 'Consistent aggression',
  paired_board: 'Paired board',
  street_flop: 'Bet on the flop',
  street_turn: 'Bet on the turn',
  street_river: 'Bet on the river',
  scare_card: 'Scare card',
  flush_completed: 'Flush card arrived',
  observer_blocks_nut_flush: 'You block the nut flush',
  opponent_bluff_rate: 'Their past bluff rate',
  expression_change: 'Expression change',
}

const isLabeled = (a) => a.probability !== null && a.was_bluff !== null
const share = (count, total) => (total ? count / total : null)

// A signal is right when it pushed toward "bluff" on a bluff, or away from it on a value bet.
function signalRecords(labeled) {
  const records = new Map()
  for (const action of labeled) {
    for (const reason of action.reasons ?? []) {
      const record = records.get(reason.code) ?? { code: reason.code, label: SIGNAL_LABELS[reason.code] ?? reason.code, seen: 0, right: 0 }
      record.seen += 1
      if ((reason.direction === 'toward_bluff') === action.was_bluff) record.right += 1
      records.set(reason.code, record)
    }
  }
  return [...records.values()]
    .map((record) => ({ ...record, accuracy: record.right / record.seen }))
    .sort((a, b) => b.seen - a.seen || a.code.localeCompare(b.code))
}

// Only hands dealt with seats count, since older ones don't say whether the user was in them.
function ownPlay(hands, myActions) {
  const dealt = hands.filter((hand) => hand.ended_at && hand.setup?.seats.includes(ME))
  const preflop = (types) => {
    const ids = new Set(myActions.filter((a) => a.street === 'preflop' && types.includes(a.action)).map((a) => a.hand_id))
    return dealt.filter((hand) => ids.has(hand.id)).length
  }
  const finished = dealt.filter((hand) => hand.result)
  const won = finished.filter((hand) => hand.result.winners.some((winner) => winner.id === ME)).length
  return {
    hands: dealt.length,
    played_rate: share(preflop(['call', 'bet', 'raise']), dealt.length),
    raised_rate: share(preflop(['bet', 'raise']), dealt.length),
    results: finished.length,
    won_rate: share(won, finished.length),
  }
}

// sessions oldest first. actions are every action of the user's sessions with numeric probability;
// those without an opponent are the user's own.
export function insightsOut(sessions, hands, actions) {
  const theirs = actions.filter((a) => a.opponent_id !== null)
  const labeled = theirs.filter(isLabeled)
  const overall = betStats(theirs)
  return {
    sessions: sessions.length,
    hands: hands.length,
    ...overall,
    // What always guessing the more common answer would have scored.
    baseline_accuracy: overall.bluff_rate === null ? null : Math.max(overall.bluff_rate, 1 - overall.bluff_rate),
    by_session: sessions
      .map((session) => ({
        id: session.id,
        label: session.label,
        created_at: session.created_at,
        ...betStats(theirs.filter((a) => a.session_id === session.id)),
      }))
      .filter((session) => session.labeled_bets > 0),
    signals: signalRecords(labeled),
    own_play: ownPlay(hands, actions.filter((a) => a.opponent_id === null)),
  }
}
