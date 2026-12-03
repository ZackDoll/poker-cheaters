import { useCallback, useState } from 'react'
import CardPicker from './CardPicker.jsx'
import './DealPrompt.css'

const CARDS_DEALT = { flop: 3, turn: 1, river: 1 }

// Shown when a betting round is over: enter the next board cards to carry on.
function DealPrompt({ street, used, onDeal, busy }) {
  const [picking, setPicking] = useState(false)
  const close = useCallback(() => setPicking(false), [])

  function confirm(cards) {
    setPicking(false)
    onDeal(cards)
  }

  return (
    <section className="dealprompt" aria-label={`Deal the ${street}`}>
      <p className="dealprompt-text">The betting is done. Enter the {street} to carry on.</p>
      <button className="dealprompt-button" type="button" disabled={busy} onClick={() => setPicking(true)}>
        Enter the {street}
      </button>
      {picking && (
        <CardPicker title={`Enter the ${street}`} count={CARDS_DEALT[street]} used={used} onConfirm={confirm} onCancel={close} />
      )}
    </section>
  )
}

export default DealPrompt
