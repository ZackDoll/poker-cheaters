import { formatChips } from '../helpers/cards.js'
import './TableSeats.css'

function statusOf(seat, table) {
  if (seat.folded) return 'Folded'
  if (seat.allIn) return 'All in'
  if (seat.id === table.toAct) return 'To act'
  return ''
}

// The pot, and everyone in the hand with what they have in front of them on this street.
function TableSeats({ table }) {
  return (
    <section className="tableseats" aria-label="Table">
      <div className="tableseats-pot" aria-live="polite">
        <span className="tableseats-pot-label">Pot</span>
        <strong className="tableseats-pot-amount">{formatChips(table.pot)}</strong>
      </div>
      <ol className="tableseats-list">
        {table.seats.map((seat) => (
          <li
            className={`tableseats-seat ${seat.id === table.toAct ? 'tableseats-acting' : ''} ${seat.folded ? 'tableseats-folded' : ''}`}
            key={seat.id}
          >
            <span className="tableseats-name">{seat.name}</span>
            <span className="tableseats-tags">
              {seat.button && <span className="tableseats-tag tableseats-dealer">D</span>}
              {seat.blind && <span className="tableseats-tag">{seat.blind}</span>}
            </span>
            <span className="tableseats-status">{statusOf(seat, table)}</span>
            <span className="tableseats-bet">{seat.bet > 0 ? formatChips(seat.bet) : ''}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

export default TableSeats
