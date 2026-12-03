import { useState } from 'react'
import { formatChips } from '../helpers/cards.js'
import { ME, nextButton } from '../helpers/table.js'
import './TableSetup.css'

const MAX_SEATS = 10

// Who is dealt into the next hand, who has the button, and the blinds. After the first hand
// everything carries over and the button moves by itself, so it is one tap to deal again.
// last: the previous hand's setup, or null. onStart gets the new setup.
function TableSetup({ opponents, last, handNumber, onStart, onAddOpponent, busy }) {
  const exists = (id) => id === ME || opponents.some((o) => o.id === id)
  const [seats, setSeats] = useState(() => (last ? last.seats.filter(exists) : [ME]))
  const [chosenButton, setChosenButton] = useState(null)
  const [smallBlind, setSmallBlind] = useState(String(last?.smallBlind ?? 1))
  const [bigBlind, setBigBlind] = useState(String(last?.bigBlind ?? 2))
  const [ante, setAnte] = useState(String(last?.ante ?? 0))
  const [editing, setEditing] = useState(!last)
  const [newName, setNewName] = useState('')
  const [addError, setAddError] = useState(null)

  const button = seats.includes(chosenButton) ? chosenButton : nextButton(last, seats)
  const nameOf = (id) => (id === ME ? 'You' : opponents.find((o) => o.id === id)?.name)
  const away = [ME, ...opponents.map((o) => o.id)].filter((id) => !seats.includes(id))
  const full = seats.length >= MAX_SEATS

  function move(index, step) {
    setSeats((current) => {
      const next = [...current]
      ;[next[index], next[index + step]] = [next[index + step], next[index]]
      return next
    })
  }

  async function addOpponent(event) {
    event.preventDefault()
    setAddError(null)
    const created = await onAddOpponent(newName)
    if (created.error) {
      setAddError(created.error)
      return
    }
    setSeats((current) => [...current, created.id])
    setNewName('')
  }

  const start = () =>
    onStart({ seats, button, smallBlind: Number(smallBlind), bigBlind: Number(bigBlind), ante: Number(ante) })

  return (
    <section className="tablesetup" aria-label="Set up the hand">
      <h2 className="tablesetup-title">{last ? `Hand ${handNumber}` : 'Who’s at the table?'}</h2>

      {editing ? (
        <>
          <p className="tablesetup-text">
            List everyone in clockwise order and mark who has the dealer button. Take yourself out if you are only
            watching.
          </p>
          <ol className="tablesetup-seats">
            {seats.map((id, index) => (
              <li className="tablesetup-seat" key={id}>
                <span className="tablesetup-name">{nameOf(id)}</span>
                <button
                  className={`tablesetup-dealer ${id === button ? 'tablesetup-dealer-on' : ''}`}
                  type="button"
                  aria-pressed={id === button}
                  onClick={() => setChosenButton(id)}
                >
                  {id === button ? 'Button' : 'Give button'}
                </button>
                <button className="tablesetup-icon" type="button" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move ${nameOf(id)} up`}>
                  ↑
                </button>
                <button
                  className="tablesetup-icon"
                  type="button"
                  disabled={index === seats.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={`Move ${nameOf(id)} down`}
                >
                  ↓
                </button>
                <button
                  className="tablesetup-icon"
                  type="button"
                  onClick={() => setSeats((current) => current.filter((seat) => seat !== id))}
                  aria-label={`Take ${nameOf(id)} out`}
                >
                  ×
                </button>
              </li>
            ))}
          </ol>

          {away.length > 0 && (
            <div className="tablesetup-away">
              {away.map((id) => (
                <button className="tablesetup-chip" key={id} type="button" disabled={full} onClick={() => setSeats((current) => [...current, id])}>
                  + {nameOf(id)}
                </button>
              ))}
            </div>
          )}
          <form className="tablesetup-add" onSubmit={addOpponent}>
            <input
              className="tablesetup-input"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="Add a new player"
              aria-label="New player name"
              maxLength={60}
            />
            <button className="tablesetup-chip" type="submit" disabled={full || !newName.trim()}>
              Add
            </button>
          </form>
          {addError && (
            <p className="tablesetup-error" role="alert">
              {addError}
            </p>
          )}

          <div className="tablesetup-blinds">
            {[
              ['Small blind', smallBlind, setSmallBlind],
              ['Big blind', bigBlind, setBigBlind],
              ['Ante (each player)', ante, setAnte],
            ].map(([label, value, onValue]) => (
              <label className="tablesetup-field" key={label}>
                {label}
                <input
                  className="tablesetup-input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={value}
                  onChange={(event) => onValue(event.target.value)}
                />
              </label>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="tablesetup-text">
            {seats.map(nameOf).join(', ')}. Blinds {formatChips(smallBlind)}/{formatChips(bigBlind)}
            {Number(ante) > 0 && `, ante ${formatChips(ante)}`}. <strong>{nameOf(button)}</strong> {button === ME ? 'have' : 'has'} the
            button.
          </p>
          <button className="tablesetup-chip" type="button" onClick={() => setEditing(true)}>
            Change players, button or blinds
          </button>
        </>
      )}

      <button className="tablesetup-start" type="button" disabled={busy || seats.length < 2} onClick={start}>
        Deal hand {handNumber}
      </button>
      {seats.length < 2 && <p className="tablesetup-text">Seat at least two players to start.</p>}
    </section>
  )
}

export default TableSetup
