import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, expect, it, vi } from 'vitest'
import { watchActivity } from '@/lib/idle'
import { sessionStore } from '@/lib/session'
import { open } from '@/test/open'
import { server } from '@/test/setup'

const answer = (status: number, data?: unknown, message?: string) => HttpResponse.json({ result: status < 400 ? 'Đã hiểu' : 'NG', code: status, data, message }, { status })
const LOAD = { timeout: 5000 }

function openSignedOut(path: string) {
  const user = open(path)
  sessionStore.clear()
  return user
}

afterEach(() => {
  vi.useRealTimers()
  localStorage.clear()
  sessionStorage.clear()
})

it('offers every provider that is set up', async () => {
  server.use(http.get('*/api/v1/auth/sso/options', () => answer(200, [{ id: 1, provider: 'AZURE_AD' }, { id: 2, provider: 'KEYCLOAK' }])))
  openSignedOut('/jobs')
  expect(await screen.findByRole('button', { name: 'Đăng nhập bằng tài khoản công ty (Microsoft)' }, LOAD)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Đăng nhập bằng tài khoản công ty (Keycloak)' })).toBeInTheDocument()
})

it('returns to the page the user came for', async () => {
  sessionStorage.setItem('ats.return-to', '/interviews')
  let query = ''
  server.use(
    http.get('*/api/v1/auth/sso/callback', ({ request }) => {
      query = new URL(request.url).search
      return answer(200, {
        user: { id: 2, fullName: 'Demo Recruiter', email: 'recruiter@example.com', role: 'RECRUITER' },
        tokens: { accessToken: 'mock-access', refreshToken: 'mock:RECRUITER', expiresInSeconds: 900 },
        newUser: false,
      })
    }),
  )
  openSignedOut('/auth/sso/callback?code=c1&state=s1')
  expect(await screen.findByRole('heading', { name: 'Phỏng vấn' }, LOAD)).toBeInTheDocument()
  expect(query).toBe('?code=c1&state=s1')
})

it('says so when the person has no account', async () => {
  server.use(http.get('*/api/v1/auth/sso/callback', () => answer(403, undefined, 'Your account has no access.')))
  openSignedOut('/auth/sso/callback?code=c2&state=s2')
  expect(await screen.findByRole('heading', { name: 'Không có quyền truy cập' }, LOAD)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Về trang đăng nhập' })).toBeInTheDocument()
})

it('ends a staff session after 30 minutes without activity, not before', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  open('/jobs')
  const stop = watchActivity()
  vi.advanceTimersByTime(29 * 60_000)
  window.dispatchEvent(new Event('keydown'))
  vi.advanceTimersByTime(29 * 60_000)
  expect(sessionStore.isStaff()).toBe(true)
  vi.advanceTimersByTime(61_000)
  expect(sessionStore.isStaff()).toBe(false)
  stop()
  vi.useRealTimers()
  await waitFor(() => expect(screen.getByText('Phiên làm việc đã kết thúc. Mời bạn đăng nhập lại.')).toBeInTheDocument(), LOAD)
})

it('keeps candidates signed in', () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  open('/my-applications', 'CANDIDATE')
  const stop = watchActivity()
  vi.advanceTimersByTime(2 * 60 * 60_000)
  expect(sessionStore.getRefreshToken()).not.toBeNull()
  stop()
})
