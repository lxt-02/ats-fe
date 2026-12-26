import { http, HttpResponse } from 'msw'
import { afterEach, expect, it, vi } from 'vitest'
import { server } from '@/test/setup'
import { viewCv } from './cv-file'
import { sessionStore } from './session'

const fakeTab = () => ({ opener: window as unknown, location: { replace: vi.fn() }, close: vi.fn() })
const start = () =>
  sessionStore.start({ id: 2, fullName: 'Demo Recruiter', email: 'recruiter@example.com', role: 'RECRUITER' }, { accessToken: 'a', refreshToken: 'r', expiresInSeconds: 900 })

afterEach(() => vi.restoreAllMocks())

it('opens the signed link in the new tab', async () => {
  const tab = fakeTab()
  vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)
  server.use(http.post('*/api/v1/candidates/1/cvs/2/link', () => HttpResponse.json({ result: 'OK', code: 200, data: { url: '/api/v1/public/cv-files/t' } })))
  start()
  await viewCv(1, 2)
  expect(tab.location.replace).toHaveBeenCalledWith('/api/v1/public/cv-files/t')
  expect(tab.opener).toBeNull()
})

it('closes the empty tab when there is no link', async () => {
  const tab = fakeTab()
  vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)
  server.use(http.post('*/api/v1/candidates/1/cvs/2/link', () => HttpResponse.json({ result: 'NG', code: 404, message: 'CV not found' }, { status: 404 })))
  start()
  await viewCv(1, 2)
  expect(tab.close).toHaveBeenCalled()
  expect(tab.location.replace).not.toHaveBeenCalled()
})
