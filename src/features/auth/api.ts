import { request } from '@/lib/api'
import { sessionStore, type AuthTokens, type Role, type SessionUser } from '@/lib/session'

interface LoginResponse {
  user: SessionUser
  tokens: AuthTokens
  newUser: boolean
}

const CALLBACK_PATH = '/auth/google/callback'

/**
 * Internal users sign in with SSO only (NFR-SEC-01). The backend redirects to Google and keeps state and PKCE
 * verifier in an HttpOnly cookie; Google then sends the browser back to our callback page.
 */
export function startGoogleSignIn() {
  const redirectUri = `${window.location.origin}${CALLBACK_PATH}`
  window.location.assign(`/api/v1/auth/google/authorize?redirectUri=${encodeURIComponent(redirectUri)}`)
}

const pending = new Map<string, Promise<SessionUser>>()

/** The authorization code works once, so a repeated call (React StrictMode) shares the first request. */
export function completeGoogleSignIn(search: string): Promise<SessionUser> {
  let login = pending.get(search)
  if (!login) {
    login = request<LoginResponse>(`/auth/google/callback${search}`, { anonymous: true }).then(startSession)
    pending.set(search, login)
  }
  return login
}

/** Only answered by the mock server (npm run dev:mock) and by dev/local-login.ts (npm run dev:local). */
export async function signInAs(role: Role): Promise<SessionUser> {
  return startSession(await request<LoginResponse>('/local/login', { method: 'POST', body: { role }, anonymous: true }))
}

function startSession({ user, tokens }: LoginResponse) {
  sessionStore.start(user, tokens)
  return user
}

export async function signOut() {
  const refreshToken = sessionStore.getRefreshToken()
  sessionStore.clear()
  if (refreshToken) {
    await request('/auth/logout', { method: 'POST', body: { refreshToken }, anonymous: true }).catch(() => undefined)
  }
}
