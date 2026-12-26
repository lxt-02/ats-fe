import { http, type HttpHandler } from 'msw'
import type { EmailLog, EmailTemplate, HmAction } from '@/features/emails/api'
import type { Notification } from '@/features/notifications/api'
import { API, fail, ok, page } from './identity'
import { daysFromNow, findJob } from './jobs'
import { applications, candidates, interviews, newId, now } from './recruiting-data'

/** In-memory stand-in for notification-service: notifications, email templates and the email log. */

let notifications: Notification[] = []
let templates: EmailTemplate[] = []
let emails: EmailLog[] = []
let hmDecision: string | null = null

const COMMON = ['companyName', 'candidateName', 'jobTitle', 'applicationCode']
const template = (type: string, name: string, subject: string, body: string): EmailTemplate => ({
  type,
  name,
  subject,
  bodyHtml: `<p>Dear {{candidateName}},</p><p>${body}</p><p>{{companyName}}</p>`,
  version: 1,
  active: true,
  variables: COMMON,
  updatedAt: null,
})

function log(type: string, applicationId: number, status: EmailLog['status'] = 'SENT', extra: Partial<EmailLog> = {}) {
  const application = applications.find((item) => item.id === applicationId)!
  const { subject, bodyHtml } = templates.find((item) => item.type === type)!
  emails.unshift({
    id: newId(),
    type,
    templateVersion: 1,
    recipient: candidates.find((item) => item.id === application.candidateId)!.email!,
    subject: subject.replace('{{jobTitle}}', findJob(application.jobId)!.title),
    body: bodyHtml,
    applicationId,
    status,
    attempts: 1,
    lastError: null,
    sentAt: status === 'SENT' ? now() : null,
    createdAt: now(),
    ...extra,
  })
}

export function resetNotifications() {
  hmDecision = null
  notifications = [
    { id: 1, type: 'APPLICATION', title: 'Candidate transferred', message: 'Candidate Candidate One has been transferred from DevOps Engineer to Senior Java Developer by Demo Recruiter.', link: '/applications/1', applicationId: 1, createdAt: daysFromNow(-1), read: false },
    { id: 2, type: 'SLA', title: 'Overdue application needs attention', message: 'Candidate Two has been in CV Reviewing for 25 business hours. Due: 25/12/2026 10:00. (Senior Java Developer)', link: null, applicationId: 2, createdAt: daysFromNow(-2), read: true },
  ]
  templates = [
    template('AUTO_REPLY', 'Application received', 'We received your application for {{jobTitle}}', 'Thank you for your application.'),
    template('REJECTION', 'Rejection', 'Your application for {{jobTitle}}', 'We decided to go on with other candidates.'),
    template('PROGRESSION', 'Next stage', 'Good news about {{jobTitle}}', 'You are through to the next stage.'),
    template('INTERVIEW_RESULT_PASS', 'Interview passed', 'Your interview for {{jobTitle}}', 'You passed the interview.'),
  ]
  emails = []
  log('AUTO_REPLY', 1)
  log('AUTO_REPLY', 2, 'FAILED', { attempts: 3, lastError: 'Connection to the mail server refused' })
}

export const notificationHandlers: HttpHandler[] = [
  http.get(`${API}/notifications/unread-count`, () => ok({ count: notifications.filter((item) => !item.read).length })),
  http.get(`${API}/notifications`, () => ok(page(notifications))),
  http.post(`${API}/notifications/read-all`, () => {
    notifications = notifications.map((item) => ({ ...item, read: true }))
    return ok(null)
  }),
  http.post(`${API}/notifications/:id/read`, ({ params }) => {
    notifications = notifications.map((item) => (item.id === Number(params.id) ? { ...item, read: true } : item))
    return ok(null)
  }),
  http.post(`${API}/notifications/decisions`, async ({ request }) => {
    const { applicationIds, decision } = (await request.json()) as { applicationIds: number[]; decision: 'REJECTION' | 'PROGRESSION' }
    const fits = (id: number) => (applications.find((item) => item.id === id)!.status === 'REJECTED') === (decision === 'REJECTION')
    const queued = applicationIds.filter(fits)
    queued.forEach((id) => log(decision, id))
    return ok({ queued: queued.length, skipped: applicationIds.filter((id) => !fits(id)).map((id) => ({ id, reason: 'Candidate is not rejected' })) })
  }),
  http.post(`${API}/notifications/interview-results`, async ({ request }) => {
    const { interviewIds } = (await request.json()) as { interviewIds: number[] }
    interviewIds.forEach((id) => log('INTERVIEW_RESULT_PASS', interviews.find((item) => item.id === id)!.applicationId))
    return ok({ queued: interviewIds.length, skipped: [] })
  }),
  http.post(`${API}/notifications/hm-profile-share`, () => ok(null)),

  http.get(`${API}/email-templates`, () => ok(templates)),
  http.put(`${API}/email-templates/:type`, async ({ params, request }) => {
    const current = templates.find((item) => item.type === params.type)!
    const next = { ...current, ...((await request.json()) as Partial<EmailTemplate>), version: current.version + 1, updatedAt: now() }
    templates = templates.map((item) => (item === current ? next : item))
    return ok(next)
  }),
  http.post(`${API}/email-templates/:type/preview`, async ({ request }) => {
    const { subject, bodyHtml } = (await request.json()) as { subject: string; bodyHtml: string }
    const fill = (text: string) => text.replace('{{candidateName}}', 'Sample Candidate').replace('{{jobTitle}}', 'Sample Job').replace('{{companyName}}', 'ATS')
    return ok({ subject: fill(subject), bodyHtml: fill(bodyHtml), bodyText: '' })
  }),
  http.get(`${API}/email-logs`, ({ request }) => {
    const query = new URL(request.url).searchParams
    const matches = (name: 'type' | 'status' | 'applicationId', item: EmailLog) => !query.get(name) || query.get(name) === String(item[name])
    return ok(page(emails.filter((item) => matches('type', item) && matches('status', item) && matches('applicationId', item) && item.recipient?.includes(query.get('recipient') ?? ''))))
  }),
  http.post(`${API}/email-logs/:id/retry`, ({ params }) => ok(Object.assign(emails.find((item) => item.id === Number(params.id))!, { status: 'SENT', lastError: null, sentAt: now() }))),

  http.get(`${API}/public/hm-actions/:token`, () => {
    const action: HmAction = {
      applicationCode: 'APP-2026-00003',
      candidateName: 'Candidate Three',
      jobTitle: 'Senior Java Developer',
      stageName: 'CV Passed',
      skills: ['Java', 'React'],
      experience: ['Software Developer, 2022 - Present'],
      expiresAt: daysFromNow(3),
      usable: hmDecision === null,
      decision: hmDecision,
    }
    return ok(action)
  }),
  http.post(`${API}/public/hm-actions/:token`, async ({ request }) => {
    const { decision, comment } = (await request.json()) as { decision: string; comment?: string }
    if (decision === 'REJECT' && !comment) return fail(400, 'A comment is required to reject the candidate')
    hmDecision = decision
    return ok(null)
  }),
]
