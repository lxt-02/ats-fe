import { http, HttpResponse, type HttpHandler } from 'msw'
import type { PrivacyNotice, PrivacyRequest } from '@/features/privacy/api'
import { API, fail, ok, page } from './identity'
import { daysFromNow, findJob } from './jobs'
import { applications, newId, now } from './recruiting-data'

/** In-memory stand-in for candidate accounts (identity-service) and personal data (core-service). */

const session = (email: string, fullName: string) =>
  ok({ user: { id: 9, fullName, email, role: 'CANDIDATE' }, tokens: { accessToken: 'mock-access', expiresInSeconds: 900, refreshToken: 'mock:CANDIDATE' }, newUser: false })

let requests: PrivacyRequest[] = []
let settings = { daysWithoutConsent: 30, talentPoolMonths: 12, requestDueDays: 20 }
let notices: PrivacyNotice[] = []

export function resetAccount() {
  settings = { daysWithoutConsent: 30, talentPoolMonths: 12, requestDueDays: 20 }
  notices = [{ version: '1.0', content: '<p>We use the data in your application only to assess it.</p>', publishedAt: daysFromNow(-90) }]
  requests = []
  addRequest('ERASURE', 'WAITING_FOR_ADMIN')
}

function addRequest(type: PrivacyRequest['type'], status: PrivacyRequest['status']) {
  requests.unshift({ id: newId(), type, status, email: 'seven@example.com', services: { CORE: 'DONE', NOTIFICATION: 'PENDING' }, createdAt: now(), dueAt: daysFromNow(20), finishedAt: null, refusalReason: null })
}

export const accountHandlers: HttpHandler[] = [
  http.post(`${API}/auth/register`, async ({ request }) => {
    const { email, fullName } = (await request.json()) as { email: string; fullName: string }
    return email === 'one@example.com' ? fail(409, 'Email already registered', { rule: 'AUTH_R1' }) : session(email, fullName)
  }),
  http.post(`${API}/auth/login`, async ({ request }) => {
    const { email, password } = (await request.json()) as { email: string; password: string }
    return password === 'Correct-1' ? session(email, 'Candidate One') : fail(401, 'Invalid email or password')
  }),
  http.post(`${API}/auth/password/forgot`, () => ok(null, 'If an account exists for this email, a reset link has been sent.')),
  http.post(`${API}/auth/password/reset`, async ({ request }) =>
    ((await request.json()) as { token: string }).token === 'valid' ? ok(null) : fail(409, 'This link is invalid or has expired. Please request a new one.', { rule: 'AUTH_R2' }),
  ),
  http.post(`${API}/auth/email/verify`, async ({ request }) =>
    ((await request.json()) as { token: string }).token === 'valid' ? ok(null) : fail(409, 'This link is invalid or has expired. Please request a new one.', { rule: 'AUTH_R2' }),
  ),
  http.post(`${API}/auth/me/email-verification`, () => ok(null)),
  http.get(`${API}/me/applications`, () =>
    ok(
      applications
        .filter((item) => item.candidateId === 1)
        .map((item) => ({ applicationId: item.id, applicationCode: item.code, jobId: item.jobId, jobTitle: findJob(item.jobId)!.title, appliedAt: item.appliedAt, status: 'UNDER_REVIEW' })),
    ),
  ),

  http.post(`${API}/public/personal-data/links`, () => ok(null, 'If this email address is in our system, you will receive a link shortly.')),
  http.get(`${API}/public/personal-data/:token`, () => ok({ inTalentPool: true, linkExpiresAt: daysFromNow(1) })),
  http.post(`${API}/public/personal-data/:token/export`, () => new HttpResponse('Sample file')),
  http.post(`${API}/public/personal-data/:token/withdraw-talent-pool`, () => ok(null, 'We will not contact you about other jobs any more.')),
  http.post(`${API}/public/personal-data/:token/erase`, () => {
    addRequest('ERASURE', 'IN_PROGRESS')
    return ok(null, 'Your request is in progress. You will receive an email when your data has been removed.')
  }),

  http.get(`${API}/privacy/requests`, ({ request }) => ok(page(requests.filter((item) => new URL(request.url).searchParams.get('all') === 'true' || !item.finishedAt)))),
  http.post(`${API}/privacy/requests/:id/:action`, async ({ params, request }) => {
    const item = requests.find((entry) => entry.id === Number(params.id))!
    if (params.action === 'refuse') Object.assign(item, { status: 'REFUSED', finishedAt: now(), refusalReason: ((await request.json()) as { reason: string }).reason })
    if (params.action === 'close') Object.assign(item, { status: 'CLOSED', finishedAt: now() })
    return ok(item)
  }),
  http.get(`${API}/privacy/settings`, () => ok(settings)),
  http.put(`${API}/privacy/settings`, async ({ request }) => ok((settings = (await request.json()) as typeof settings))),
  http.get(`${API}/privacy/notices`, () => ok(notices)),
  http.post(`${API}/privacy/notices`, async ({ request }) => {
    const notice = { ...((await request.json()) as { version: string; content: string }), publishedAt: now() }
    if (notices.some((item) => item.version === notice.version)) return fail(409, 'This version has already been published.', { rule: 'PRIVACY_R5' })
    notices = [notice, ...notices]
    return ok(notice, undefined, 201)
  }),
]
