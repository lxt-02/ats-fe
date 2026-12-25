import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '@/test/setup'
import { ApiError, request } from './api'
import { sessionStore } from './session'

const user = { id: 2, fullName: 'Demo Recruiter', email: 'recruiter@example.com', role: 'RECRUITER' as const }
const tokens = (accessToken: string, refreshToken: string) => ({ accessToken, refreshToken, expiresInSeconds: 900 })
const envelope = (data: unknown) => HttpResponse.json({ result: 'OK', code: 200, data })

describe('request', () => {
  it('refreshes an expired session once for parallel requests and retries them', async () => {
    sessionStore.start(user, tokens('expired', 'r1'))
    let refreshes = 0
    server.use(
      http.post('*/api/v1/auth/refresh', async ({ request: call }) => {
        refreshes++
        expect(await call.json()).toEqual({ refreshToken: 'r1' })
        return envelope(tokens('fresh', 'r2'))
      }),
      http.get('*/api/v1/skills', ({ request: call }) =>
        call.headers.get('Authorization') === 'Bearer fresh'
          ? envelope(['ok'])
          : HttpResponse.json({ result: 'NG', code: 401, message: 'Access token is invalid or expired' }, { status: 401 }),
      ),
    )
    expect(await Promise.all([request('/skills'), request('/skills')])).toEqual([['ok'], ['ok']])
    expect(refreshes).toBe(1)
    expect(sessionStore.getRefreshToken()).toBe('r2')
  })

  it('signs out when the refresh token is refused', async () => {
    sessionStore.start(user, tokens('expired', 'revoked'))
    server.use(http.get('*/api/v1/skills', () => HttpResponse.json({ result: 'NG', code: 401, message: 'No' }, { status: 401 })))
    await expect(request('/skills')).rejects.toMatchObject({ status: 401 })
    expect(sessionStore.getRefreshToken()).toBeNull()
  })

  it('exposes the business rule of a refusal', async () => {
    sessionStore.start(user, tokens('a', 'r'))
    server.use(
      http.get('*/api/v1/skills', () =>
        HttpResponse.json({ result: 'NG', code: 409, message: 'Full', data: { rule: 'JOB_R9', openings: 2 } }, { status: 409 }),
      ),
    )
    const error = await request('/skills').catch((cause: unknown) => cause)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 409, rule: 'JOB_R9', message: 'Full', details: { openings: 2 } })
  })
})
