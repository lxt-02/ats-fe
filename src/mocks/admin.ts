import { http, HttpResponse, type HttpHandler } from 'msw'
import type { AuditEntry, FailedEvent, InterviewTemplate, OfferPolicy, PortalUser, SkillDetail, SsoConfiguration, StageColumn } from '@/features/admin/api'
import { STAGES, type Stage } from '@/features/pipeline/types'
import type { RecruitmentCost } from '@/features/reports/api'
import type { SlaSettings } from '@/features/sla/api'
import { toBusinessDate } from '@/lib/format'
import type { Role } from '@/lib/session'
import { API, fail, ok, page, users } from './identity'
import { daysFromNow, departments, findJob, skills } from './jobs'
import { applications, candidates, newId, now } from './recruiting-data'

/** In-memory stand-in for the administration, time limits and reports of the backend. */

let people: PortalUser[] = []
let teams: { id: number; parentId: number | null; name: string; description: string | null }[] = []
let catalogue: SkillDetail[] = []
let columns: StageColumn[] = []
let templates: InterviewTemplate[] = []
let policy: OfferPolicy
let limits: SlaSettings
let sso: SsoConfiguration[] = []
let audit: AuditEntry[] = []
let costs: RecruitmentCost[] = []
let events: FailedEvent[] = []

export function resetAdmin() {
  people = users.map((user) => ({ ...user, departmentId: 1, phone: null, authProvider: 'GOOGLE', status: 'ACTIVE' }))
  teams = departments.map((item) => ({ ...item, parentId: null, description: null }))
  catalogue = skills.map((item) => ({ ...item, category: null, alternativeNames: item.name === 'JavaScript' ? ['JS'] : [] }))
  columns = (Object.keys(STAGES) as Stage[]).map((status, index) => ({ id: index + 1, status, name: STAGES[status], order: index + 1, color: '#6366f1' }))
  templates = [{ id: 1, name: 'Technical interview notes', fileName: 'interview-notes.xlsx', sizeBytes: 5200, active: true, createdAt: daysFromNow(-60) }]
  policy = { hrDirectorEmail: 'director@example.com', defaultValidityDays: 5, limits: { VND: 50_000_000 } }
  limits = {
    stages: (['NEW', 'CV_SCREENING', 'HM_INTERVIEW'] as const).map((stage) => ({ stage, limitHours: 24, enabled: true, owner: stage === 'HM_INTERVIEW' ? 'HIRING_MANAGER' : 'RECRUITER', escalationContact: 'HIRING_MANAGER' })),
    workingDays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'],
    workingHours: [
      { start: '08:30:00', end: '12:00:00' },
      { start: '13:00:00', end: '17:30:00' },
    ],
    holidays: { '2027-01-01': 'New Year' },
  }
  sso = []
  costs = [{ id: 1, date: toBusinessDate(daysFromNow(-10)), amount: 3_500_000, source: 'LINKEDIN', jobId: 1, jobTitle: findJob(1)!.title, description: 'Promoted post' }]
  const by = { userId: 1, userName: 'Demo Admin', ipAddress: '10.0.0.12' }
  audit = [
    { id: 3, entityType: 'OFFER_SETTINGS', entityId: 1, action: 'UPDATE', changes: [{ field: 'defaultValidityDays', oldValue: 7, newValue: 5 }], ...by, occurredAt: daysFromNow(-1) },
    { id: 2, entityType: 'USER', entityId: null, action: 'ACCESS_DENIED', changes: [], userId: 3, userName: 'Demo Manager', ipAddress: '10.0.0.31', occurredAt: daysFromNow(-2) },
    { id: 1, entityType: 'JOB', entityId: 1, action: 'CREATE', changes: [{ field: 'title', oldValue: null, newValue: 'Sample Job' }], userId: 2, userName: 'Demo Recruiter', ipAddress: '10.0.0.20', occurredAt: daysFromNow(-3) },
  ]
  events = [
    { id: 1, eventType: 'ApplicationSubmitted', consumer: 'notification-service', attempts: 3, lastError: 'Connection to the mail server refused', failedAt: daysFromNow(-1) },
    { id: 2, eventType: 'InterviewScheduled', consumer: 'notification-service', attempts: 3, lastError: 'Connection to the mail server refused', failedAt: daysFromNow(-1) },
  ]
}

/** Changes the item with this id in place and answers with it. */
const patch = async <T extends { id: number }>(items: T[], id: unknown, request: Request) => ok(Object.assign(items.find((item) => item.id === Number(id))!, await request.json()))
const spent = (items: RecruitmentCost[]) => items.reduce((sum, item) => sum + item.amount, 0)
const withTitle = (cost: Omit<RecruitmentCost, 'jobTitle'>) => ({ ...cost, jobTitle: cost.jobId === null ? null : findJob(cost.jobId)!.title })
const query = (request: Request) => new URL(request.url).searchParams
const gone = () => new HttpResponse(null, { status: 204 })

/** The stages an application went through, for the funnel */
const reached = (stage: Stage) => (item: (typeof applications)[number]) => item.transitions.some((step) => step.toStatus === stage)
const rate = (part: number, all: number) => (all === 0 ? null : Math.round((part / all) * 1000) / 10)

export const adminHandlers: HttpHandler[] = [
  http.get(`${API}/users`, ({ request }) => {
    const search = query(request)
    const keyword = (search.get('keyword') ?? '').toLowerCase()
    const found = people.filter(
      (user) =>
        (!search.get('role') || user.role === search.get('role')) && (!search.get('status') || user.status === search.get('status')) && `${user.fullName} ${user.email}`.toLowerCase().includes(keyword),
    )
    return ok(page(found, Number(search.get('page') ?? 1), Number(search.get('size') ?? 20)))
  }),
  http.post(`${API}/users/local`, async ({ request }) => {
    const body = (await request.json()) as { fullName: string; email: string; role: Role; phone: string | null; departmentId: number | null }
    if (people.some((user) => user.email === body.email)) return fail(409, 'Email already exists')
    const user: PortalUser = { ...body, id: newId(), authProvider: 'LOCAL', status: 'ACTIVE' }
    people.push(user)
    return ok(user, undefined, 201)
  }),
  http.put(`${API}/users/:id/profile`, ({ params, request }) => patch(people, params.id, request)),
  http.patch(`${API}/users/:id/:field`, ({ params, request }) => patch(people, params.id, request)),
  http.get(`${API}/departments`, () => ok(teams)),
  http.post(`${API}/departments`, async ({ request }) => {
    teams.push({ ...((await request.json()) as Omit<(typeof teams)[number], 'id'>), id: newId() })
    return ok(teams.at(-1), undefined, 201)
  }),
  http.put(`${API}/departments/:id`, ({ params, request }) => patch(teams, params.id, request)),
  http.delete(`${API}/departments/:id`, ({ params }) => {
    teams = teams.filter((item) => item.id !== Number(params.id))
    return gone()
  }),

  http.get(`${API}/skills`, () => ok(catalogue)),
  http.post(`${API}/skills`, async ({ request }) => {
    const skill = { ...((await request.json()) as { name: string; category: string | null }), id: newId(), alternativeNames: [] }
    catalogue.push(skill)
    return ok(skill, undefined, 201)
  }),
  http.put(`${API}/skills/:id/alternative-names`, async ({ params, request }) => {
    const { names } = (await request.json()) as { names: string[] }
    return ok(Object.assign(catalogue.find((item) => item.id === Number(params.id))!, { alternativeNames: names }))
  }),
  http.get(`${API}/pipeline/stages`, () => ok(columns)),
  http.put(`${API}/pipeline/stages/:id`, ({ params, request }) => patch(columns, params.id, request)),
  http.get(`${API}/interview-templates`, ({ request }) => ok(templates.filter((item) => query(request).get('active') !== 'true' || item.active))),
  http.post(`${API}/interview-templates`, async ({ request }) => {
    const form = await request.formData()
    const file = form.get('file') as File
    templates.unshift({ id: newId(), name: String(form.get('name') ?? file.name), fileName: file.name, sizeBytes: file.size, active: true, createdAt: now() })
    return ok(templates[0], undefined, 201)
  }),
  http.put(`${API}/interview-templates/:id`, ({ params, request }) => patch(templates, params.id, request)),
  http.get(`${API}/offer-policy`, () => ok(policy)),
  http.put(`${API}/offer-policy`, async ({ request }) => ok((policy = (await request.json()) as OfferPolicy))),
  http.get(`${API}/stage-time-limits`, () => ok(limits)),
  http.put(`${API}/stage-time-limits`, async ({ request }) => ok((limits = (await request.json()) as SlaSettings))),

  // Signing in leaves the page for the provider, which the sample data cannot answer.
  http.get(`${API}/auth/sso/options`, () => ok([])),
  http.get(`${API}/sso-configurations`, () => ok(sso)),
  http.post(`${API}/sso-configurations`, async ({ request }) => {
    const body = (await request.json()) as Omit<SsoConfiguration, 'id' | 'active'>
    if (!body.clientSecretRef?.startsWith('ATS_SSO_')) return fail(400, 'Enter the name of the environment variable that has the client secret, not the secret itself. The name starts with ATS_SSO_.', { rule: 'SSO_R2' })
    sso.push({ ...body, id: newId(), active: true })
    return ok(sso.at(-1), undefined, 201)
  }),
  http.put(`${API}/sso-configurations/:id`, ({ params, request }) => patch(sso, params.id, request)),
  http.patch(`${API}/sso-configurations/:id/status`, ({ params, request }) => patch(sso, params.id, request)),
  http.delete(`${API}/sso-configurations/:id`, ({ params }) => {
    sso = sso.filter((item) => item.id !== Number(params.id))
    return gone()
  }),

  http.get(`${API}/audit-logs`, ({ request }) => {
    const search = query(request)
    const same = (name: string, value: unknown) => !search.get(name) || search.get(name) === String(value)
    const found = audit.filter(
      (item) =>
        same('entityType', item.entityType) &&
        same('entityId', item.entityId) &&
        same('action', item.action) &&
        same('userId', item.userId) &&
        (!search.get('from') || toBusinessDate(item.occurredAt) >= search.get('from')!) &&
        (!search.get('to') || toBusinessDate(item.occurredAt) <= search.get('to')!),
    )
    return ok(page(found, Number(search.get('page') ?? 1), Number(search.get('size') ?? 20)))
  }),

  http.get(`${API}/failed-events`, () => ok(page(events))),
  http.post(`${API}/failed-events/replay`, async ({ request }) => {
    const { ids } = (await request.json()) as { ids: number[] }
    events = events.filter((event) => !ids.includes(event.id))
    return ok(null)
  }),
  http.post(`${API}/failed-events/:id/dismiss`, ({ params }) => {
    events = events.filter((event) => event.id !== Number(params.id))
    return ok(null)
  }),

  http.get(`${API}/overdue-applications/alerts`, () => ok([{ id: 1, applicationId: 2, level: 'WARNING', message: 'Candidate Two has been in CV Reviewing for 19 business hours. Due: 27/12/2026 00:29.', raisedAt: daysFromNow(-1) }])),
  http.get(`${API}/overdue-applications`, () =>
    ok(
      page(
        applications.slice(0, 2).map((item, index) => ({
          applicationId: item.id,
          applicationCode: item.code,
          candidateName: candidates.find((candidate) => candidate.id === item.candidateId)!.fullName,
          jobTitle: findJob(item.jobId)!.title,
          stage: item.status,
          ownerRole: 'RECRUITER',
          ownerName: users[1].fullName,
          dueAt: daysFromNow(index === 0 ? -1 : 0.1),
          overdue: index === 0,
          minutesLeft: index === 0 ? -500 : 90,
        })),
      ),
    ),
  ),

  http.get(`${API}/recruitment-costs`, () => ok(costs)),
  http.post(`${API}/recruitment-costs`, async ({ request }) => {
    const cost = withTitle({ ...((await request.json()) as RecruitmentCost), id: newId() })
    costs.unshift(cost)
    return ok(cost, undefined, 201)
  }),
  http.put(`${API}/recruitment-costs/:id`, async ({ params, request }) => {
    const id = Number(params.id)
    const cost = withTitle({ ...((await request.json()) as RecruitmentCost), id })
    costs = costs.map((item) => (item.id === id ? cost : item))
    return ok(cost)
  }),
  http.delete(`${API}/recruitment-costs/:id`, ({ params }) => {
    costs = costs.filter((item) => item.id !== Number(params.id))
    return gone()
  }),

  http.get(`${API}/reports/export`, () => new HttpResponse('Sample file')),
  http.get(`${API}/reports/pipeline`, ({ request }) => {
    const jobId = query(request).get('jobId')
    const mine = applications.filter((item) => !jobId || item.jobId === Number(jobId))
    const count = (stage: Stage) => mine.filter(reached(stage)).length
    const steps: Stage[] = ['NEW', 'CV_SCREENING', 'CV_PASSED', 'TECHNICAL_INTERVIEW', 'TECH_PASSED', 'HM_INTERVIEW', 'OFFERED', 'HIRED']
    return ok({
      totalApplications: mine.length,
      funnel: steps.map((stage) => ({ stage, label: STAGES[stage], count: count(stage), percentOfApplications: rate(count(stage), mine.length) })),
      conversions: steps.slice(1).map((stage, index) => ({
        key: stage,
        label: `${STAGES[steps[index]]} → ${STAGES[stage]}`,
        from: count(steps[index]),
        to: count(stage),
        rate: rate(count(stage), count(steps[index])),
      })),
      outcomes: { IN_PROGRESS: mine.filter((item) => item.status !== 'HIRED' && item.status !== 'REJECTED').length, HIRED: count('HIRED'), REJECTED: mine.filter((item) => item.status === 'REJECTED').length },
      averageDaysToHire: null,
      totalCost: spent(costs),
      costPerHire: count('HIRED') > 0 ? spent(costs) / count('HIRED') : null,
      teamAssignments: [{ departmentId: 1, name: 'Engineering', candidates: count('OFFERED') }],
    })
  }),
  http.get(`${API}/reports/sources`, () => {
    const groups = Map.groupBy(applications, (item) => item.source ?? 'OTHER')
    const rows = [...groups].map(([source, items]) => {
      const count = (stage: Stage) => items.filter(reached(stage)).length
      return {
        source,
        applications: items.length,
        cvPassed: count('CV_PASSED'),
        interviewed: count('TECHNICAL_INTERVIEW'),
        offered: count('OFFERED'),
        hired: count('HIRED'),
        cvPassRate: rate(count('CV_PASSED'), items.length),
        hireRate: rate(count('HIRED'), items.length),
        cost: spent(costs.filter((cost) => cost.source === source)),
        costPerHire: null,
      }
    })
    return ok({ rows })
  }),
]
