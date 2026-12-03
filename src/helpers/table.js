// The seat of the person using the tracker. Every other seat is an opponent id.
export const ME = 'me'

const TABLE_SEATS = 6

// The chairs clockwise: a player id, or null when empty. Older hands only stored who was seated,
// so they fill the first chairs. With no hand yet, only you are sitting.
export function slotsOf(setup) {
  if (setup?.slots) return setup.slots
  const seats = setup?.seats ?? [ME]
  return Array.from({ length: Math.max(TABLE_SEATS, seats.length) }, (_, index) => seats[index] ?? null)
}

// Who has the button next: the first player after last hand's button who is still seated.
export function nextButton(last, seats) {
  if (last) {
    const from = last.seats.indexOf(last.button)
    for (let step = 1; step <= last.seats.length; step += 1) {
      const id = last.seats[(from + step) % last.seats.length]
      if (seats.includes(id)) return id
    }
  }
  return seats[0]
}

// Past tense reads correctly for both "You" and a name.
export function describeAction(action, formatChips) {
  const size = formatChips(action.bet_size)
  const allIn = action.all_in ? ', all in' : ''
  switch (action.action) {
    case 'bet':
      return `bet ${size} into ${formatChips(action.pot_size)}${allIn}`
    case 'raise':
      return `raised to ${size}${allIn}`
    case 'call':
      return `called ${size}${allIn}`
    default:
      return action.action === 'fold' ? 'folded' : 'checked'
  }
}
