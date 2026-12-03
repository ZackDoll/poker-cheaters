import Avatar from './Avatar.jsx'
import PlayingCard from './PlayingCard.jsx'
import { formatChips, parseCard } from '../helpers/cards.js'
import './PokerTable.css'

const DEAL_STEP_MS = 110

// Seats run clockwise around the oval, starting at the bottom. Returns -1 to 1 on each axis.
function seatPlace(index, count) {
  const angle = Math.PI / 2 + (index * 2 * Math.PI) / count
  return { '--seat-x': Math.cos(angle).toFixed(4), '--seat-y': Math.sin(angle).toFixed(4) }
}

function seatStatus(seat) {
  if (seat.folded) return 'Folded'
  if (seat.allIn) return 'All in'
  return seat.hint || (seat.acting ? 'To act' : '') // The gold ring already shows whose turn it is.
}

// Two cards, dealt one at a time around the table. Unknown cards stay face down.
function HoleCards({ seat, dealt }) {
  return (
    <span className="pokertable-hole">
      {[0, 1].map((round) => (
        <PlayingCard
          key={round}
          size="sm"
          deal
          dealDelay={(round * dealt + seat.dealOrder) * DEAL_STEP_MS}
          faceDown={!seat.cards?.[round]}
          {...parseCard(seat.cards?.[round])}
        />
      ))}
    </span>
  )
}

// The table seen from above. slots is clockwise, one entry per chair: null for an empty chair, or
//   { id, name, button, blind, bet, folded, allIn, acting, inHand, cards, dealOrder, hint }
// onEmpty(index) puts a plus on the empty chairs. onSeat(seat, index) makes a player clickable when
// they have a hint saying what the click does. children go in the middle of the felt.
function PokerTable({ slots, onEmpty, onSeat, children }) {
  const dealt = slots.filter((seat) => seat?.inHand).length
  return (
    <section className="pokertable" aria-label="Poker table">
      <div className="pokertable-rim">
        <div className="pokertable-felt"></div>
      </div>
      <div className="pokertable-center">{children}</div>

      {slots.map((seat, index) => {
        const place = seatPlace(index, slots.length)
        if (!seat) {
          if (!onEmpty) return null
          return (
            <div className="pokertable-seat" key={`empty-${index}`} style={place}>
              <button className="pokertable-add" type="button" onClick={() => onEmpty(index)} aria-label={`Add a player to seat ${index + 1}`}>
                +
              </button>
            </div>
          )
        }
        const Plate = onSeat && seat.hint ? 'button' : 'div'
        const clickable = Plate === 'button' ? { type: 'button', onClick: () => onSeat(seat, index) } : {}
        return (
          <div key={seat.id} style={place} className="pokertable-place">
            <div className={`pokertable-seat ${seat.folded ? 'pokertable-folded' : ''}`}>
              {seat.inHand && <HoleCards seat={seat} dealt={dealt} />}
              <Plate className={`pokertable-plate ${seat.acting ? 'pokertable-acting' : ''}`} {...clickable}>
                <Avatar name={seat.name} size={32} />
                <span className="pokertable-who">
                  <span className="pokertable-name">{seat.name}</span>
                  <span className="pokertable-status">{seatStatus(seat)}</span>
                </span>
                {seat.button && (
                  <span className="pokertable-dealer" title="Dealer button">
                    D
                  </span>
                )}
                {seat.blind && <span className="pokertable-blind">{seat.blind}</span>}
              </Plate>
            </div>
            {seat.bet > 0 && (
              <span className="pokertable-bet">
                <span className="pokertable-chip" aria-hidden="true"></span>
                {formatChips(seat.bet)}
              </span>
            )}
          </div>
        )
      })}
    </section>
  )
}

export default PokerTable
