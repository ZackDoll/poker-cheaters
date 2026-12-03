import { useEffect, useState } from 'react'
import { getSettings, saveSettings } from '../helpers/settings.js'
import { apiErrorText, deleteAllData } from '../helpers/tracker.js'
import './SettingsPage.css'

const CONFIRM_WORD = 'DELETE'

const BLINDS = [
  ['Small blind', 'smallBlind'],
  ['Big blind', 'bigBlind'],
  ['Ante (each player)', 'ante'],
]

// Browsers hide ids and names until camera access has been allowed once.
async function listCameras() {
  const devices = (await navigator.mediaDevices?.enumerateDevices()) ?? []
  return devices.filter((device) => device.kind === 'videoinput' && device.deviceId)
}

function SettingsPage() {
  const [settings, setSettings] = useState(getSettings)
  const [saveFailed, setSaveFailed] = useState(false)
  const [cameras, setCameras] = useState([])
  const [cameraNote, setCameraNote] = useState('')
  const [confirmText, setConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteNote, setDeleteNote] = useState(null) // { error, text }

  function update(changes) {
    setSettings((current) => ({ ...current, ...changes }))
    setSaveFailed(!saveSettings(changes))
  }

  useEffect(() => {
    listCameras()
      .then(setCameras)
      .catch(() => {})
  }, [])

  // Asks for permission, then turns the camera straight off again: only the names are needed.
  async function findCameras() {
    setCameraNote('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      stream.getTracks().forEach((track) => track.stop())
      const found = await listCameras()
      setCameras(found)
      if (found.length === 0) setCameraNote('No camera was found on this device.')
    } catch {
      setCameraNote('Couldn’t reach a camera. Allow access in your browser, and check no other app is using it.')
    }
  }

  async function deleteEverything(event) {
    event.preventDefault()
    setDeleting(true)
    setDeleteNote(null)
    try {
      await deleteAllData()
      setConfirmText('')
      setDeleteNote({ text: 'All your tracker data has been deleted.' })
    } catch (error) {
      setDeleteNote({ error: true, text: apiErrorText(error) })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="settings-page">
      <header>
        <div className="settings-eyebrow">SETTINGS</div>
        <h1 className="settings-title">Settings</h1>
        <p className="settings-text">Preferences are saved in this browser as you change them.</p>
        {saveFailed && (
          <p className="settings-error" role="alert">
            This browser wouldn’t save that. It may be blocking site storage.
          </p>
        )}
      </header>

      <section className="settings-card">
        <h2 className="settings-subtitle">How reads are shown</h2>
        {[
          ['percent', 'Percentage', 'For example 41%'],
          ['words', 'Low, medium or high', 'Less false precision, since the estimate is not a probability'],
        ].map(([value, label, hint]) => (
          <label className="settings-choice" key={value}>
            <input type="radio" name="readStyle" checked={settings.readStyle === value} onChange={() => update({ readStyle: value })} />
            <span>
              {label}
              <span className="settings-hint">{hint}</span>
            </span>
          </label>
        ))}
      </section>

      <section className="settings-card">
        <h2 className="settings-subtitle">Starting blinds</h2>
        <p className="settings-hint">Filled in for the first hand of a session. After that, the last hand’s blinds carry over.</p>
        <div className="settings-blinds">
          {BLINDS.map(([label, key]) => (
            <label className="settings-field" key={key}>
              {label}
              <input
                className="settings-input"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={settings[key]}
                onChange={(event) => update({ [key]: event.target.value })}
              />
            </label>
          ))}
        </div>
      </section>

      <section className="settings-card">
        <h2 className="settings-subtitle">Camera</h2>
        {cameras.length > 0 ? (
          <label className="settings-field">
            Camera for the face read
            <select className="settings-input" value={settings.cameraId} onChange={(event) => update({ cameraId: event.target.value })}>
              <option value="">Let the browser choose</option>
              {cameras.map((camera, index) => (
                <option key={camera.deviceId} value={camera.deviceId}>
                  {camera.label || `Camera ${index + 1}`}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <button className="settings-button" type="button" onClick={findCameras}>
            Find my cameras
          </button>
        )}
        {cameraNote && (
          <p className="settings-error" role="alert">
            {cameraNote}
          </p>
        )}
        <p className="settings-hint">The microphone is never used.</p>
      </section>

      <section className="settings-card">
        <h2 className="settings-subtitle">Your data</h2>
        <p className="settings-hint">
          Saved to your account: your Google name, email and picture, plus the sessions, hands, cards, actions and opponent
          names you enter. From the camera, only derived expression scores are saved. Video is never recorded or uploaded.
          Data is kept until you delete it.
        </p>
        <form className="settings-delete" onSubmit={deleteEverything}>
          <label className="settings-field">
            Delete every session and opponent. This can’t be undone. Type {CONFIRM_WORD} to confirm.
            <input className="settings-input" value={confirmText} onChange={(event) => setConfirmText(event.target.value)} autoComplete="off" />
          </label>
          <button className="settings-button settings-danger" type="submit" disabled={deleting || confirmText !== CONFIRM_WORD}>
            {deleting ? 'Deleting…' : 'Delete all tracker data'}
          </button>
        </form>
        {deleteNote && (
          <p className={deleteNote.error ? 'settings-error' : 'settings-done'} role="status">
            {deleteNote.text}
          </p>
        )}
      </section>
    </div>
  )
}

export default SettingsPage
