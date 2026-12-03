import { useCallback, useState } from 'react'
import CardPicker from './CardPicker.jsx'
import PlayingCard from './PlayingCard.jsx'
import PokerTable from './PokerTable.jsx'
import { formatChips, parseCard } from '../helpers/cards.js'
import { ME, slotsOf } from '../helpers/table.js'
import './LiveTable.css'

const BOARD_CARDS = 5
const FLOP_CARDS = 3
const DEAL_STEP_MS = 140

// The hand being played, on the felt: everyone's cards and bets, the board and the pot. Tap your
// own seat to enter your two cards (optional, they sharpen blocker reads).
function LiveTable({ hand, onMyCards, busy }) {
  const [picking, setPicking] = useState(false)
  const close = useCallback(() => setPicking(false), [])
  const { table, board, setup } = hand

  // Cards go out starting with the player after the button.
  const buttonAt = setup.seats.indexOf(setup.button)
  const dealOrder = (id) => (setup.seats.indexOf(id) - buttonAt - 1 + setup.seats.length) % setup.seats.length

  const slots = slotsOf(setup).map((id) => {
    if (!id) return null
    const seat = table.seats.find((s) => s.id === id)
    return {
      ...seat,
      inHand: true,
      acting: id === table.toAct,
      dealOrder: dealOrder(id),
      cards: id === ME ? hand.my_cards : hand.shown[id],
      hint: id === ME ? (hand.my_cards.length ? 'Change cards' : 'Add cards') : '',
    }
  })

  function confirm(cards) {
    setPicking(false)
    onMyCards(cards)
  }

  return (
    <>
      <PokerTable slots={slots} onSeat={busy ? undefined : () => setPicking(true)}>
        <div className="livetable-pot" aria-live="polite">
          Pot <strong className="livetable-pot-amount">{formatChips(table.pot)}</strong>
        </div>
        <div className="livetable-board" aria-label="Board">
          {Array.from({ length: BOARD_CARDS }, (_, index) =>
            board[index] ? (
              <PlayingCard
                key={board[index]}
                deal
                dealDelay={index < FLOP_CARDS ? index * DEAL_STEP_MS : 0}
                {...parseCard(board[index])}
              />
            ) : (
              <span className="livetable-empty playing-card" key={`empty-${index}`} aria-hidden="true"></span>
            ),
          )}
        </div>
      </PokerTable>
      {picking && (
        <CardPicker
          title="Your two cards"
          count={2}
          used={[...board, ...Object.values(hand.shown).flat()]}
          onConfirm={confirm}
          onCancel={close}
        />
      )}
    </>
  )
}

export default LiveTable
