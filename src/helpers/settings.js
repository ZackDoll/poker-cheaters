// Preferences kept in this browser only (localStorage). Nothing here is sent to the server.
import { getLikelihoodTone } from './format.js'

const KEY = 'tell-settings'

const DEFAULTS = {
  readStyle: 'percent', // 'percent' | 'words'
  cameraId: '', // '' lets the browser choose
  smallBlind: 1,
  bigBlind: 2,
  ante: 0,
}

export function getSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) }
  } catch {
    return { ...DEFAULTS } // Storage blocked or the value is damaged.
  }
}

// Returns false when the browser would not keep it.
export function saveSettings(changes) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...getSettings(), ...changes }))
    return true
  } catch {
    return false
  }
}

const WORDS = { low: 'Low', mid: 'Medium', high: 'High' }

// A read (0-100) in the style the user picked.
export function readText(percent) {
  return getSettings().readStyle === 'words' ? WORDS[getLikelihoodTone(percent)] : `${percent}%`
}
