import { useSyncExternalStore } from 'react'

export type Role = 'ADMIN' | 'RECRUITER' | 'HIRING_MANAGER' | 'CANDIDATE'

export interface SessionUser {
  id: number
  fullName: string
  email: string
  role: Role
}

export interface AuthTokens {
  accessToken: string
  expiresInSeconds: number
  refreshToken: string
}

interface StoredSession {
  user: SessionUser
  refreshToken: string
  startedAt?: number
  /** Time of the last sign-in or refresh, in any tab */
  renewedAt?: number
}

/**
 * The backend returns both tokens in the response body. The short-lived access token stays in memory; the
 * refresh token is kept in localStorage so a page reload does not sign the user out.
 */
const STORAGE_KEY = 'ats.session'
const listeners = new Set<() => void>()

let accessToken: string | null = null
let expired = false
let session: StoredSession | null = readStorage()

function readStorage(): StoredSession | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as StoredSession | null
  } catch {
    return null
  }
}

function notify() {
  listeners.forEach((listener) => listener())
}

function store(next: StoredSession | null) {
  session = next
  if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  else localStorage.removeItem(STORAGE_KEY)
  notify()
}

// Another tab signed in, signed out or refreshed: follow it.
window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY && event.key !== null) return
  const next = readStorage()
  if (next?.user.id !== session?.user.id) accessToken = null
  session = next
  notify()
})

export const sessionStore = {
  getAccessToken: () => accessToken,
  /** Read from storage, not memory: another tab may have rotated the token. */
  isStaff: () => !!session && session.user.role !== 'CANDIDATE',
  getStartedAt: () => session?.startedAt ?? 0,
  getRenewedAt: () => session?.renewedAt ?? 0,
  getRefreshToken: () => readStorage()?.refreshToken ?? null,
  start(user: SessionUser, tokens: AuthTokens) {
    accessToken = tokens.accessToken
    expired = false
    const { id, fullName, email, role } = user
    store({ user: { id, fullName, email, role }, refreshToken: tokens.refreshToken, startedAt: Date.now(), renewedAt: Date.now() })
  },
  renew(tokens: AuthTokens) {
    accessToken = tokens.accessToken
    if (session) store({ ...session, refreshToken: tokens.refreshToken, renewedAt: Date.now() })
  },
  clear() {
    accessToken = null
    expired = false
    store(null)
  },
  /** The session ended without the user asking for it. */
  expire() {
    accessToken = null
    expired = true
    store(null)
  },
}

export function useSessionExpired(): boolean {
  return useSyncExternalStore(subscribe, () => expired)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSessionUser(): SessionUser | null {
  return useSyncExternalStore(subscribe, () => session)?.user ?? null
}
