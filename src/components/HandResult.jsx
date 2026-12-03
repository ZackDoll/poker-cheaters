import { useState } from 'react'
import { formatChips } from '../helpers/cards.js'
import './HandResult.css'

// The end of a hand: who takes each pot. A pot only one player can win, or where every hand is
// known, is already decided. Otherwise tap the winner, or several for a split.
// onFinish gets one list of player ids per pot.
function HandResult({ table, onFinish, busy }) {
  const [picked, setPicked] = useState({}) // pot index -> ids tapped by the user
  const nameOf = (id) => table.seats.find((seat) => seat.id === id).name
  const winners = table.pots.map((_, index) => picked[index] ?? table.known_winners[index] ?? [])

  function toggle(index, id) {
    const current = winners[index]
    setPicked({ ...picked, [index]: current.includes(id) ? current.filter((other) => other !== id) : [...current, id] })
  }

  const potName = (index) => (table.pots.length === 1 ? 'Pot' : index === 0 ? 'Main pot' : `Side pot ${index}`)

  return (
    <section className="handresult" aria-label="Result">
      <h2 className="handresult-title">{table.phase === 'won' ? 'Everyone else folded' : 'Who won?'}</h2>
      {table.returned && (
        <p className="handresult-text">
          {formatChips(table.returned.amount)} nobody called goes back to {nameOf(table.returned.id)}.
        </p>
      )}
      {table.pots.map((pot, index) => (
        <div className="handresult-pot" key={pot.eligible.join()}>
          <span>
            {potName(index)} <strong>{formatChips(pot.amount)}</strong>
          </span>
          <div className="handresult-players">
            {pot.eligible.map((id) => (
              <button
                key={id}
                type="button"
                className={`handresult-player ${winners[index].includes(id) ? 'handresult-winner' : ''}`}
                aria-pressed={winners[index].includes(id)}
                disabled={pot.eligible.length === 1}
                onClick={() => toggle(index, id)}
              >
                {nameOf(id)}
              </button>
            ))}
          </div>
        </div>
      ))}
      {table.phase === 'showdown' && (
        <p className="handresult-text">Tap more than one player for a split pot. Enter the shown cards below to work it out for you.</p>
      )}
      <button
        className="handresult-finish"
        type="button"
        disabled={busy || winners.some((ids) => ids.length === 0)}
        onClick={() => onFinish(winners)}
      >
        Pay out and finish hand
      </button>
    </section>
  )
}

export default HandResult
