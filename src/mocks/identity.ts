import { http, HttpResponse, type HttpHandler } from 'msw'
import type { Role } from '@/lib/session'

/** In-memory stand-in for identity-service, and the helpers every mock module answers with. */

export const API = '*/api/v1'

export const users = [
  { id: 1, fullName: 'Demo Admin', email: 'admin@example.com', role: 'ADMIN' as Role },
  { id: 2, fullName: 'Demo Recruiter', email: 'recruiter@example.com', role: 'RECRUITER' as Role },
  { id: 3, fullName: 'Demo Manager', email: 'manager@example.com', role: 'HIRING_MANAGER' as Role },
  { id: 4, fullName: 'Second Manager', email: 'manager2@example.com', role: 'HIRING_MANAGER' as Role },
]

export let currentUser = users[1]

export function actAs(role: Role) {
  // Candidates only reach endpoints that do not look at the staff user.
  currentUser = users.find((user) => user.role === role) ?? users[1]
}

export const ok = <T,>(data: T, message?: string, status = 200) => HttpResponse.json({ result: 'OK', code: status, message, data }, { status })
export const fail = (status: number, message: string, data?: object) => HttpResponse.json({ result: 'NG', code: status, message, data }, { status })
export const page = <T,>(items: T[], number = 1, size = 100) => ({
  items: items.slice((number - 1) * size, number * size),
  page: number,
  size,
  totalElements: items.length,
  totalPages: Math.ceil(items.length / size),
})
const tokens = () => ({ tokenType: 'Bearer', accessToken: 'mock-access', expiresInSeconds: 900, refreshToken: `mock:${currentUser.role}`, refreshExpiresInSeconds: 604800 })

export const identityHandlers: HttpHandler[] = [
  http.post(`${API}/local/login`, async ({ request }) => {
    const { role } = (await request.json()) as { role: Role }
    actAs(role)
    return ok({ user: currentUser, tokens: tokens(), newUser: false })
  }),
  http.post(`${API}/auth/refresh`, async ({ request }) => {
    const { refreshToken } = (await request.json()) as { refreshToken: string }
    if (refreshToken === 'mock:CANDIDATE') return ok({ ...tokens(), refreshToken })
    const user = users.find((item) => refreshToken === `mock:${item.role}`)
    if (!user) return fail(401, 'Refresh token is invalid or expired')
    actAs(user.role)
    return ok(tokens())
  }),
  http.post(`${API}/auth/logout`, () => new HttpResponse(null, { status: 204 })),
  http.get(`${API}/users/:id`, ({ params }) => ok(users.find((user) => user.id === Number(params.id)))),
]
