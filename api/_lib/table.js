// Follows one no-limit hold'em hand. Given the seats, the blinds and every action so far, it
// works out whose turn it is, what they owe, the pot and side pots, and when a street or the
// hand is over. Nothing here is stored: each request replays the hand, so undoing an action is
// just deleting it.
//
// setup:   { seats: [playerId...] clockwise, button: playerId, smallBlind, bigBlind, ante }
// actions: [{ playerId, street, action, amount, allIn }] in the order they happened. For a bet or
//          raise, amount is the street total they bet or raised to. For a call, it is the chips added.
// Stacks are not tracked, so a player is all in only when an action says so.
import { BOARD_SIZE, STREETS } from './cards.js'
import { bestHand, compareHands } from './handEval.js'

export const ME = 'me' // The seat of the person using the tracker.

// Chips are kept to two decimals so cash amounts like 0.25 add up exactly.
export const cents = (value) => Math.round(value * 100) / 100
const sum = (values) => cents(values.reduce((total, value) => total + value, 0))

const streetOf = (board) => STREETS.find((street) => BOARD_SIZE[street] === board.length)

// Seats clockwise, starting `offset` seats after the button.
function seatsFromButton({ seats, button }, offset) {
  const start = seats.indexOf(button) + offset
  return seats.map((_, index) => seats[(start + index) % seats.length])
}

// Heads-up, the button posts the small blind and acts first before the flop.
function blindSeats(setup) {
  const [small, big] = seatsFromButton(setup, setup.seats.length === 2 ? 0 : 1)
  return { small, big }
}

function actingOrder(setup, street) {
  if (street !== 'preflop') return seatsFromButton(setup, 1)
  return seatsFromButton(setup, setup.seats.length === 2 ? 0 : 3)
}

// 'early' | 'middle' | 'late' before the flop. The button and the seat before it are late, and
// the blinds are null (except the heads-up button) because neither position rule describes them.
export function positionOf(setup, id) {
  if (setup.seats.length === 2) return id === setup.button ? 'late' : null
  const order = seatsFromButton(setup, 3).slice(0, setup.seats.length - 2) // First to act ... button.
  const index = order.indexOf(id)
  if (index === -1) return null
  if (index >= order.length - 2) return 'late'
  return index < Math.ceil((order.length - 2) / 2) ? 'early' : 'middle'
}

// Splits what everyone put in into a main pot and side pots. Chips nobody could match go back.
function settle(seats, committed, folded) {
  const paid = { ...committed }
  const [top, second] = [...seats].sort((a, b) => paid[b] - paid[a])
  const extra = cents(paid[top] - paid[second])
  const returned = extra > 0 ? { id: top, amount: extra } : null
  paid[top] = paid[second]

  const pots = []
  let floor = 0
  for (const level of [...new Set(seats.map((id) => paid[id]))].sort((a, b) => a - b)) {
    if (level <= floor) continue
    const amount = cents((level - floor) * seats.filter((id) => paid[id] >= level).length)
    const eligible = seats.filter((id) => paid[id] >= level && !folded.has(id))
    const last = pots[pots.length - 1]
    // A layer is only a side pot when fewer players can win it.
    if (last && (eligible.length === 0 || eligible.length === last.eligible.length)) last.amount = cents(last.amount + amount)
    else pots.push({ amount, eligible })
    floor = level
  }
  return { pots, returned }
}

// Where the hand stands. phase is:
//   'betting'  someone is due to act (toAct)
//   'deal'     the betting is finished and the next board cards are due (nextStreet)
//   'won'      everyone else folded
//   'showdown' the river betting is finished
export function replay(setup, actions, board) {
  const { seats } = setup
  const blinds = blindSeats(setup)
  const folded = new Set()
  const allIn = new Set()
  const committed = Object.fromEntries(seats.map((id) => [id, setup.ante]))
  let street, bets, acted, lastRaise, order

  const openStreet = (name) => {
    street = name
    bets = Object.fromEntries(seats.map((id) => [id, 0]))
    acted = new Set()
    lastRaise = setup.bigBlind
    order = actingOrder(setup, name)
  }
  const pay = (id, amount) => {
    bets[id] = cents(bets[id] + amount)
    committed[id] = cents(committed[id] + amount)
  }

  openStreet('preflop')
  pay(blinds.small, setup.smallBlind)
  pay(blinds.big, setup.bigBlind)

  for (const { playerId: id, street: on, action, amount, allIn: shoved } of actions) {
    if (!seats.includes(id)) continue
    if (on !== street) openStreet(on)
    if (action === 'fold') folded.add(id)
    else if (action === 'call') pay(id, amount)
    else if (action === 'bet' || action === 'raise') {
      lastRaise = Math.max(lastRaise, cents(amount - Math.max(...Object.values(bets))))
      pay(id, cents(amount - bets[id]))
      acted.clear() // Everyone else has to respond.
    }
    if (shoved) allIn.add(id)
    acted.add(id)
    const next = seats.indexOf(id) + 1
    order = seats.map((_, index) => seats[(next + index) % seats.length])
  }
  if (streetOf(board) !== street) openStreet(streetOf(board))

  const currentBet = Math.max(...Object.values(bets))
  const live = seats.filter((id) => !folded.has(id))
  const able = live.filter((id) => !allIn.has(id))
  // With nobody left to bet against, a player only acts when they still owe chips.
  const due = order.find((id) => able.includes(id) && (bets[id] < currentBet || (!acted.has(id) && able.length > 1)))

  let phase = 'betting'
  if (live.length === 1) phase = 'won'
  else if (!due) phase = street === 'river' ? 'showdown' : 'deal'

  const toAct = phase === 'betting' ? due : null
  const toCall = toAct ? cents(currentBet - bets[toAct]) : 0
  const legal = []
  if (toAct) {
    legal.push('fold', toCall > 0 ? 'call' : 'check')
    if (able.length > 1) legal.push(currentBet > 0 ? 'raise' : 'bet')
  }
  return {
    phase,
    street,
    nextStreet: phase === 'deal' ? STREETS[STREETS.indexOf(street) + 1] : null,
    pot: sum(Object.values(committed)),
    live,
    seats: seats.map((id) => ({
      id,
      bet: bets[id],
      folded: folded.has(id),
      allIn: allIn.has(id),
      button: id === setup.button,
      blind: id === blinds.small ? 'SB' : id === blinds.big ? 'BB' : null,
    })),
    toAct,
    toCall,
    currentBet,
    // A suggestion, not a rule: the tracker has to accept what really happened at the table.
    minRaiseTo: cents(currentBet + lastRaise),
    legal,
    ...(phase === 'won' || phase === 'showdown' ? settle(seats, committed, folded) : { pots: [], returned: null }),
  }
}

// Checks one action against the table. Returns a message to show, or null when it is fine.
export function actionProblem(table, { playerId, action, amount, allIn }) {
  if (table.phase === 'deal') return `Deal the ${table.nextStreet} first`
  if (table.phase !== 'betting') return 'The betting in this hand is over'
  if (playerId !== table.toAct) return 'It is another player’s turn. Reload to see the latest hand'
  if (!table.legal.includes(action)) return `They can’t ${action} here`
  if (action === 'call') {
    if (amount <= 0 || amount > table.toCall) return `A call here is at most ${table.toCall}`
    if (amount < table.toCall && !allIn) return `A call here is ${table.toCall}, unless they are all in`
  }
  if (action === 'bet' && amount <= 0) return 'Enter how much they bet'
  if (action === 'raise' && amount <= table.currentBet) {
    return `A raise has to be to more than ${table.currentBet}. If they are all in for less, log an all-in call`
  }
  return null
}

// The winners of each pot, or null for a pot where a needed hand is not known.
export function knownWinners(pots, board, cardsOf) {
  return pots.map(({ eligible }) => {
    if (eligible.length === 1) return eligible
    if (board.length !== BOARD_SIZE.river || !eligible.every((id) => cardsOf[id]?.length === 2)) return null
    const hands = eligible.map((id) => ({ id, hand: bestHand([...cardsOf[id], ...board]) }))
    const best = hands.reduce((a, b) => (compareHands(b.hand, a.hand) > 0 ? b : a)).hand
    return hands.filter((h) => compareHands(h.hand, best) === 0).map((h) => h.id)
  })
}

// Pays each pot to its winners. Odd chips go to the first winners after the button.
export function payOut(setup, pots, winners) {
  const won = new Map()
  const order = seatsFromButton(setup, 1)
  pots.forEach(({ amount }, index) => {
    const scale = Number.isInteger(amount) ? 1 : 100 // Split whole chips, or cents for cash amounts.
    const ids = order.filter((id) => winners[index].includes(id))
    const units = Math.round(amount * scale)
    ids.forEach((id, place) => {
      const share = Math.floor(units / ids.length) + (place < units % ids.length ? 1 : 0)
      won.set(id, cents((won.get(id) ?? 0) + share / scale))
    })
  })
  return { pot: sum(pots.map((pot) => pot.amount)), winners: [...won].map(([id, amount]) => ({ id, amount })) }
}
