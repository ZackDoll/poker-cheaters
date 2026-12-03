import { useState } from 'react'
import PokerTable from './PokerTable.jsx'
import SeatPicker from './SeatPicker.jsx'
import { getSettings } from '../helpers/settings.js'
import { ME, nextButton, slotsOf } from '../helpers/table.js'
import './TableSetup.css'

// The table between hands: tap a plus to seat someone, tap a player to give them the button or
// free their seat. Everything carries over from the last hand and the button moves by itself.
// last: the previous hand's setup, or null. onStart gets the new setup.
function TableSetup({ opponents, last, handNumber, onStart, onAddOpponent, busy }) {
  const people = [{ id: ME, name: 'You' }, ...opponents]
  const [slots, setSlots] = useState(() => slotsOf(last).map((id) => (people.some((p) => p.id === id) ? id : null)))
  const [chosenButton, setChosenButton] = useState(null)
  const [picking, setPicking] = useState(null) // Index of the chair being changed.
  const [blinds, setBlinds] = useState(() => {
    const from = last ?? getSettings()
    return { smallBlind: String(from.smallBlind), bigBlind: String(from.bigBlind), ante: String(from.ante ?? 0) }
  })

  const seats = slots.filter(Boolean)
  const button = seats.includes(chosenButton) ? chosenButton : nextButton(last, seats)
  const personAt = (index) => people.find((p) => p.id === slots[index])

  function put(id) {
    setSlots((current) => current.map((seated, index) => (index === picking ? id : seated)))
    setPicking(null)
  }

  const start = () =>
    onStart({
      slots,
      seats,
      button,
      smallBlind: Number(blinds.smallBlind),
      bigBlind: Number(blinds.bigBlind),
      ante: Number(blinds.ante),
    })

  return (
    <div className="tablesetup">
      <PokerTable
        slots={slots.map((id, index) => id && { ...personAt(index), button: id === button, hint: 'Change' })}
        onEmpty={setPicking}
        onSeat={(_, index) => setPicking(index)}
      >
        <button className="tablesetup-start" type="button" disabled={busy || seats.length < 2} onClick={start}>
          Deal hand {handNumber}
        </button>
        {seats.length < 2 && <p className="tablesetup-text">Tap a + to seat at least two players</p>}
      </PokerTable>

      <div className="tablesetup-blinds">
        {[
          ['Small blind', 'smallBlind'],
          ['Big blind', 'bigBlind'],
          ['Ante (each player)', 'ante'],
        ].map(([label, key]) => (
          <label className="tablesetup-field" key={key}>
            {label}
            <input
              className="tablesetup-input"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={blinds[key]}
              onChange={(event) => setBlinds({ ...blinds, [key]: event.target.value })}
            />
          </label>
        ))}
      </div>

      {picking !== null && (
        <SeatPicker
          player={personAt(picking)}
          people={people.filter((p) => !slots.includes(p.id))}
          onSit={put}
          onCreate={onAddOpponent}
          onButton={() => {
            setChosenButton(slots[picking])
            setPicking(null)
          }}
          onRemove={() => put(null)}
          onClose={() => setPicking(null)}
        />
      )}
    </div>
  )
}

export default TableSetup
