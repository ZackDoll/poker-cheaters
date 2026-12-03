import { useEffect, useRef, useState } from 'react'
import './SeatPicker.css'

// What to do with one chair. An empty chair (no player) offers who can sit there, or a new name.
// A taken chair offers the dealer button, or to free the seat.
// people: [{ id, name }] not seated yet. onCreate(name) resolves to a new player or { error }.
function SeatPicker({ player, people, onSit, onCreate, onButton, onRemove, onClose }) {
  const dialogRef = useRef(null)
  const [name, setName] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  // A native modal dialog keeps the focus inside and closes on Escape.
  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  async function create(event) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const created = await onCreate(name)
    setBusy(false)
    if (created.error) setError(created.error)
    else onSit(created.id)
  }

  return (
    <dialog
      className="seatpicker"
      ref={dialogRef}
      aria-label={player ? player.name : 'Who sits here?'}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose() // The backdrop.
      }}
    >
      <div className="seatpicker-body">
        <h2 className="seatpicker-title">{player ? player.name : 'Who sits here?'}</h2>
        {player ? (
          <div className="seatpicker-options">
            <button className="seatpicker-option" type="button" onClick={onButton}>
              Give the dealer button
            </button>
            <button className="seatpicker-option seatpicker-remove" type="button" onClick={onRemove}>
              Remove from the table
            </button>
          </div>
        ) : (
          <>
            {people.length > 0 && (
              <div className="seatpicker-options">
                {people.map((person) => (
                  <button className="seatpicker-option" key={person.id} type="button" onClick={() => onSit(person.id)}>
                    {person.name}
                  </button>
                ))}
              </div>
            )}
            <form className="seatpicker-new" onSubmit={create}>
              <input
                className="seatpicker-input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Someone new"
                aria-label="New player name"
                maxLength={60}
              />
              <button className="seatpicker-option" type="submit" disabled={busy || !name.trim()}>
                Add
              </button>
            </form>
            {error && (
              <p className="seatpicker-error" role="alert">
                {error}
              </p>
            )}
          </>
        )}
        <button className="seatpicker-cancel" type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </dialog>
  )
}

export default SeatPicker
