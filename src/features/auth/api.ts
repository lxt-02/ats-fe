import { useQuery } from '@tanstack/react-query'
import { request } from '@/lib/api'
import { sessionStore, type AuthTokens, type Role, type SessionUser } from '@/lib/session'

export interface LoginResponse {
  user: SessionUser
  tokens: AuthTokens
  newUser: boolean
}

export type Provider = 'google' | 'linkedin' | 'sso'

export type CorporateProvider = 'KEYCLOAK' | 'AZURE_AD' | 'GOOGLE'

/** The identity providers that staff can sign in with (UC-00.1). Empty until an administrator has set one up. */
export function useCorporateSignIns() {
  return useQuery({
    queryKey: ['sso', 'options'],
    queryFn: () => request<{ id: number; provider: CorporateProvider }[]>('/auth/sso/options', { anonymous: true }),
  })
}

const RETURN_TO = 'ats.return-to'

/** The browser leaves the portal, so the page the user came for is kept for the callback page. */
export function startCorporateSignIn(id: number, returnTo?: string) {
  if (returnTo) sessionStorage.setItem(RETURN_TO, returnTo)
  else sessionStorage.removeItem(RETURN_TO)
  window.location.assign(`/api/v1/auth/sso/${id}/authorize`)
}

export const returnPath = (provider: Provider) => (provider === 'sso' ? sessionStorage.getItem(RETURN_TO) : null) ?? '/'

/**
 * Candidates may use Google, LinkedIn or a password. The backend redirects to the provider and keeps the state in an HttpOnly cookie; the provider then sends the browser to our callback page.
 */
export function startSignIn(provider: Exclude<Provider, 'sso'>) {
  const redirectUri = `${window.location.origin}/auth/${provider}/callback`
  window.location.assign(`/api/v1/auth/${provider}/authorize?redirectUri=${encodeURIComponent(redirectUri)}`)
}

const pending = new Map<string, Promise<SessionUser>>()

/** The authorization code works once, so a repeated call (React StrictMode) shares the first request. */
export function completeSignIn(provider: Provider, search: string): Promise<SessionUser> {
  let login = pending.get(search)
  if (!login) {
    login = request<LoginResponse>(`/auth/${provider}/callback${search}`, { anonymous: true }).then(startSession)
    pending.set(search, login)
  }
  return login
}

/** Only answered by the mock server (npm run dev:mock) and by dev/local-login.ts (npm run dev:local). */
export async function signInAs(role: Role): Promise<SessionUser> {
  return startSession(await request<LoginResponse>('/local/login', { method: 'POST', body: { role }, anonymous: true }))
}

export function startSession({ user, tokens }: LoginResponse) {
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
