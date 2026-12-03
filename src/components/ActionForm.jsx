import { useState } from 'react'
import { formatChips } from '../helpers/cards.js'
import { capitalize } from '../helpers/format.js'
import { ME } from '../helpers/table.js'
import './ActionForm.css'

const POT_SIZES = [
  ['⅓ pot', 1 / 3],
  ['½ pot', 1 / 2],
  ['¾ pot', 3 / 4],
  ['Pot', 1],
]

// Suggested totals for a bet or raise. A pot-sized raise counts the call first.
function suggestions({ currentBet, toCall, pot, minRaiseTo }) {
  const unit = [currentBet, toCall, pot, minRaiseTo].every(Number.isInteger) ? 1 : 100
  const round = (value) => Math.round(value * unit) / unit
  const options = POT_SIZES.map(([label, share]) => [label, round(currentBet + (pot + toCall) * share)])
  return [['Min', minRaiseTo], ...options.filter(([, amount]) => amount > minRaiseTo)]
}

// Logs what the player whose turn it is did. The table says who that is, what they owe and what
// they can do. Remount it (with a key) for each turn so nothing carries over.
// onSubmit gets { playerId, action, amount, allIn }.
function ActionForm({ table, onSubmit, busy, error }) {
  const [sizing, setSizing] = useState(null) // 'bet' | 'raise' | 'call' (a short all-in call) | null
  const [amount, setAmount] = useState('')
  const [allIn, setAllIn] = useState(false)

  const { toAct, toCall, legal } = table
  const actor = table.seats.find((seat) => seat.id === toAct)
  const aggressive = legal.find((name) => name === 'bet' || name === 'raise')
  const send = (action, size = 0, shoved = false) => onSubmit({ playerId: toAct, action, amount: size, allIn: shoved })

  function open(name) {
    setSizing(name)
    setAmount('')
    setAllIn(name === 'call')
  }

  function submit(event) {
    event.preventDefault()
    send(sizing, Number(amount), allIn)
  }

  const amountLabel = { bet: 'Bet', raise: 'Raised to (total this street)', call: 'Chips they called with' }[sizing]

  return (
    <section className="actionform" aria-label="Log an action">
      <header className="actionform-header">
        <h2 className="actionform-title">{toAct === ME ? 'Your turn' : `${actor.name}’s turn`}</h2>
        <span className="actionform-label">
          {capitalize(table.street)}
          {toCall > 0 && ` · ${formatChips(toCall)} to call`}
        </span>
      </header>

      <div className="actionform-buttons">
        <button className="actionform-action" type="button" disabled={busy} onClick={() => send('fold')}>
          Fold
        </button>
        {legal.includes('check') && (
          <button className="actionform-action" type="button" disabled={busy} onClick={() => send('check')}>
            Check
          </button>
        )}
        {legal.includes('call') && (
          <button className="actionform-action" type="button" disabled={busy} onClick={() => send('call', toCall)}>
            Call {formatChips(toCall)}
          </button>
        )}
        {aggressive && (
          <button
            className={`actionform-action ${sizing === aggressive ? 'actionform-action-on' : ''}`}
            type="button"
            disabled={busy}
            aria-expanded={sizing === aggressive}
            onClick={() => open(aggressive)}
          >
            {capitalize(aggressive)}
          </button>
        )}
        {legal.includes('call') && (
          <button
            className={`actionform-action ${sizing === 'call' ? 'actionform-action-on' : ''}`}
            type="button"
            disabled={busy}
            aria-expanded={sizing === 'call'}
            onClick={() => open('call')}
          >
            Call all in
          </button>
        )}
      </div>

      {sizing && (
        <form className="actionform-fields" onSubmit={submit}>
          {sizing !== 'call' && (
            <div className="actionform-chips">
              {suggestions(table).map(([label, size]) => (
                <button className="actionform-chip" key={label} type="button" onClick={() => setAmount(String(size))}>
                  {label} · {formatChips(size)}
                </button>
              ))}
            </div>
          )}
          <label className="actionform-field">
            <span className="actionform-label">{amountLabel}</span>
            <input
              className="actionform-input"
              type="number"
              inputMode="decimal"
              min="0"
              max={sizing === 'call' ? toCall : undefined}
              step="any"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              autoFocus
              required
            />
          </label>
          {sizing !== 'call' && (
            <label className="actionform-check">
              <input type="checkbox" checked={allIn} onChange={(event) => setAllIn(event.target.checked)} />
              This puts {toAct === ME ? 'you' : 'them'} all in
            </label>
          )}
          <button className="actionform-submit" type="submit" disabled={busy}>
            {busy ? 'Logging…' : `Log ${sizing}`}
          </button>
        </form>
      )}

      {error && (
        <p className="actionform-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

export default ActionForm
