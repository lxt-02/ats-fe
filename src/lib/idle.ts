import { focusManager } from '@tanstack/react-query'
import { refreshAccessToken } from './api'
import { sessionStore } from './session'

/**
 * Staff sessions end after 30 minutes of inactivity (NFR-SEC-01). The backend's refresh token lives that long, so it
 * may only be renewed while somebody uses the portal: lists that reload by themselves pause soon after the last input.
 */
const SIGN_OUT_AFTER = 30 * 60_000
const PAUSE_AFTER = 5 * 60_000
/** Keeps the refresh token close to the last activity without a refresh for every click */
const RENEW_AFTER = 5 * 60_000
const CHECK_EVERY = 10_000

/** Shared by all tabs: working in one keeps the others signed in. */
const STORAGE_KEY = 'ats.last-activity'
const EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']

const idleFor = () => Date.now() - Math.max(Number(localStorage.getItem(STORAGE_KEY)), sessionStore.getStartedAt())

/** Returns false when the session has ended. */
function check(): boolean {
  if (!sessionStore.isStaff()) {
    focusManager.setFocused(undefined)
    return false
  }
  const idle = idleFor()
  if (idle >= SIGN_OUT_AFTER) {
    sessionStore.expire()
    return false
  }
  focusManager.setFocused(idle >= PAUSE_AFTER ? false : undefined)
  return true
}

let recordedAt = 0

function recordActivity() {
  if (Date.now() - recordedAt < CHECK_EVERY) return
  // After the computer slept, the first movement must not bring the old session back.
  if (!check()) return
  recordedAt = Date.now()
  localStorage.setItem(STORAGE_KEY, String(recordedAt))
  check()
  if (recordedAt - sessionStore.getRenewedAt() >= RENEW_AFTER) refreshAccessToken().catch(() => undefined)
}

export function watchActivity(): () => void {
  recordedAt = 0
  check()
  const timer = setInterval(check, CHECK_EVERY)
  EVENTS.forEach((name) => window.addEventListener(name, recordActivity, { passive: true }))
  return () => {
    clearInterval(timer)
    EVENTS.forEach((name) => window.removeEventListener(name, recordActivity))
    focusManager.setFocused(undefined)
  }
}
