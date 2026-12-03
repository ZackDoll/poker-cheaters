import { useCallback, useState } from 'react'
import CardPicker from './CardPicker.jsx'
import PlayingCard from './PlayingCard.jsx'
import { capitalize } from '../helpers/format.js'
import { STREET_BY_BOARD_SIZE, parseCard } from '../helpers/cards.js'
import './TrackerBoard.css'

function Slots({ cards, total }) {
  return Array.from({ length: total }, (_, index) =>
    cards[index] ? (
      <PlayingCard key={cards[index]} size="md" {...parseCard(cards[index])} />
    ) : (
      <span className="trackerboard-empty" key={`empty-${index}`} aria-hidden="true"></span>
    ),
  )
}

// The board so far, plus your own two cards when you are in the hand (optional, they sharpen
// blocker reads). used: cards already placed elsewhere. onMyCards gets the new pair.
function TrackerBoard({ board, myCards, seated, used, onMyCards, busy }) {
  const [picking, setPicking] = useState(false)
  const close = useCallback(() => setPicking(false), [])

  function confirm(cards) {
    setPicking(false)
    onMyCards(cards)
  }

  return (
    <section className="trackerboard" aria-label="Board">
      <header className="trackerboard-header">
        <h2 className="trackerboard-title">Board</h2>
        <span className="trackerboard-street">{capitalize(STREET_BY_BOARD_SIZE[board.length])}</span>
      </header>

      <div className="trackerboard-cards">
        <Slots cards={board} total={5} />
      </div>

      {seated && (
        <div className="trackerboard-mine">
          <span className="trackerboard-label">Your cards</span>
          <div className="trackerboard-cards">
            <Slots cards={myCards} total={2} />
          </div>
          <button className="trackerboard-button" type="button" disabled={busy} onClick={() => setPicking(true)}>
            {myCards.length ? 'Change' : 'Add your cards'}
          </button>
        </div>
      )}

      {picking && <CardPicker title="Your two cards" count={2} used={used} onConfirm={confirm} onCancel={close} />}
    </section>
  )
}

export default TrackerBoard
