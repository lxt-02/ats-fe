import { http, HttpResponse, type HttpHandler } from 'msw'
import type { BulkAction, Job, JobAction, JobPayload, JobStatus } from '@/features/jobs/types'
import { API, currentUser, fail, ok, page } from './identity'

/** In-memory stand-in for the job module of core-service, with its main rules. */

const DAY = 24 * 60 * 60 * 1000
export const daysFromNow = (days: number) => new Date(Date.now() + days * DAY).toISOString()

export const departments = ['Engineering', 'Design', 'Product', 'Marketing', 'Data'].map((name, index) => ({ id: index + 1, name }))
export const skills = ['Java', 'Spring Boot', 'PostgreSQL', 'React', 'TypeScript', 'Docker', 'Kubernetes', 'AWS', 'Figma', 'Python', 'SQL', 'Project Management'].map(
  (name, index) => ({ id: index + 1, name }),
)
function sample(id: number, title: string, departmentId: number, status: JobStatus, skillIds: number[], extra: Partial<Job> = {}): Job {
  return {
    id,
    title,
    department: departments[departmentId - 1],
    employmentType: 'FULL_TIME',
    location: 'Ho Chi Minh City, Vietnam',
    positionsCount: 2,
    hiredCount: 0,
    reservedCount: 0,
    salaryMin: 25_000_000,
    salaryMax: 45_000_000,
    salaryCurrency: 'VND',
    description: '<h2>Responsibilities</h2><ul><li>Design and build product features with the team</li><li>Review code and keep quality high</li></ul><h2>Requirements</h2><ul><li>3+ years of relevant experience</li></ul>',
    skills: skillIds.map((skillId) => ({ ...skills[skillId - 1], level: 'REQUIRED' })),
    minExperienceYears: null,
    hiringManagerId: 3,
    recruiterId: 2,
    deadline: daysFromNow(30).slice(0, 10),
    priority: 'NORMAL',
    requiresApproval: true,
    status,
    readyToPublish: false,
    rejectionReason: null,
    utmSource: null,
    utmMedium: null,
    publishedAt: status === 'PUBLISHED' || status === 'CLOSED' ? daysFromNow(-id) : null,
    closedAt: null,
    applicationCount: status === 'PUBLISHED' || status === 'CLOSED' ? id * 7 : 0,
    createdAt: daysFromNow(-id - 5),
    updatedAt: daysFromNow(-id),
    version: 0,
    ...extra,
  }
}

export let jobs: Job[] = []

export function resetJobs() {
  jobs = [
    sample(1, 'Senior Java Developer', 1, 'PUBLISHED', [1, 2, 3], { hiredCount: 1, priority: 'HIGH' }),
    sample(2, 'UI/UX Designer', 2, 'DRAFT', [9], { readyToPublish: true }),
    sample(3, 'Product Manager', 3, 'PENDING_APPROVAL', [12]),
    sample(4, 'DevOps Engineer', 1, 'PUBLISHED', [6, 7, 8]),
    sample(5, 'Marketing Specialist', 4, 'CLOSED', [12]),
    sample(6, 'Data Analyst', 5, 'DRAFT', [10, 11], { rejectionReason: 'Please add the reporting tools we use.' }),
    sample(7, 'Frontend Engineer', 1, 'PUBLISHED', [4, 5]),
    sample(8, 'QA Engineer', 1, 'DRAFT', [], { description: null, hiringManagerId: null }),
  ]
}
resetJobs()

const visibleJobs = () => (currentUser.role === 'HIRING_MANAGER' ? jobs.filter((job) => job.hiringManagerId === currentUser.id) : jobs)
export const findJob = (id: unknown) => visibleJobs().find((job) => job.id === Number(id))
const complete = (job: Job) => !!job.department && !!job.description && job.skills.length > 0 && job.hiringManagerId !== null

function fromPayload(payload: JobPayload) {
  const { departmentId, skillIds, preferredSkillIds, recruiterId: _recruiter, version: _version, ...fields } = payload
  return {
    ...fields,
    department: departments.find((item) => item.id === departmentId) ?? null,
    skills: skills
      .filter((item) => skillIds.includes(item.id))
      .map((item) => ({ ...item, level: preferredSkillIds.includes(item.id) ? ('PREFERRED' as const) : ('REQUIRED' as const) })),
  }
}

export function putJob(job: Job, changes: Partial<Job>): Job {
  const next = { ...job, ...changes, version: job.version + 1, updatedAt: new Date().toISOString() }
  jobs = jobs.map((item) => (item.id === job.id ? next : item))
  return next
}

const FROM: Record<JobAction, JobStatus[]> = {
  submit: ['DRAFT'],
  approve: ['PENDING_APPROVAL'],
  reject: ['PENDING_APPROVAL'],
  publish: ['DRAFT'],
  unpublish: ['PUBLISHED'],
  close: ['DRAFT', 'PENDING_APPROVAL', 'PUBLISHED'],
  reopen: ['CLOSED'],
}

/** Returns the changed job, or the rule and message that refuse the action. */
function perform(job: Job, action: JobAction, reason?: string): Job | { rule: string; message: string } {
  if (!FROM[action].includes(job.status)) return { rule: 'JOB_R6', message: `Cannot ${action} a job in status ${job.status}.` }
  if ((action === 'submit' || action === 'publish') && !complete(job)) {
    return { rule: 'JOB_R1', message: 'Please fill in all required fields marked with (*) before submitting.' }
  }
  if (action === 'publish' && !job.readyToPublish) {
    return { rule: 'JOB_R5', message: 'This job requires Hiring Manager approval before it can be published.' }
  }
  switch (action) {
    case 'submit':
      return putJob(job, job.requiresApproval ? { status: 'PENDING_APPROVAL', rejectionReason: null } : { readyToPublish: true, rejectionReason: null })
    case 'approve':
      return putJob(job, { status: 'DRAFT', readyToPublish: true })
    case 'reject':
      return putJob(job, { status: 'DRAFT', rejectionReason: reason })
    case 'publish':
      return putJob(job, { status: 'PUBLISHED', readyToPublish: false, publishedAt: new Date().toISOString() })
    case 'unpublish':
      return putJob(job, { status: 'DRAFT', readyToPublish: true, publishedAt: null })
    case 'close':
      return putJob(job, { status: 'CLOSED', readyToPublish: false, closedAt: new Date().toISOString() })
    case 'reopen':
      return putJob(job, { status: 'DRAFT', readyToPublish: true, closedAt: null, publishedAt: null })
  }
}

export const jobHandlers: HttpHandler[] = [
  http.get(`${API}/departments`, () => ok(departments)),
  http.get(`${API}/skills`, () => ok(skills)),
  http.get(`${API}/jobs`, ({ request }) => {
    const query = new URL(request.url).searchParams
    const keyword = (query.get('keyword') ?? '').toLowerCase()
    const items = visibleJobs()
      .filter((job) => job.title.toLowerCase().includes(keyword) && (!query.get('status') || job.status === query.get('status')))
      .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
    return ok(page(items, Number(query.get('page') ?? 1), Number(query.get('size') ?? 6)))
  }),
  http.get(`${API}/jobs/stats`, () => {
    const count = (status: JobStatus) => visibleJobs().filter((job) => job.status === status).length
    return ok({
      total: visibleJobs().length,
      published: count('PUBLISHED'),
      draft: count('DRAFT'),
      pendingApproval: count('PENDING_APPROVAL'),
      closed: count('CLOSED'),
    })
  }),
  http.post(`${API}/jobs/bulk-actions`, async ({ request }) => {
    const { action, jobIds } = (await request.json()) as { action: BulkAction; jobIds: number[] }
    const results = jobIds.map((jobId) => {
      const job = findJob(jobId)!
      if (action === 'DELETE') {
        if (job.status !== 'DRAFT' || job.applicationCount > 0) {
          return { jobId, success: false, message: 'Only draft jobs without applications can be deleted.' }
        }
        jobs = jobs.filter((item) => item.id !== jobId)
        return { jobId, success: true, message: null }
      }
      const result = perform(job, action === 'PUBLISH' ? 'publish' : 'close')
      return 'rule' in result ? { jobId, success: false, message: result.message } : { jobId, success: true, message: null }
    })
    const succeeded = results.filter((result) => result.success).length
    return ok({ succeeded, failed: results.length - succeeded, results })
  }),
  http.get(`${API}/jobs/:id`, ({ params }) => {
    const job = findJob(params.id)
    return job ? ok(job) : fail(404, 'Job not found')
  }),
  http.post(`${API}/jobs`, async ({ request }) => {
    const payload = (await request.json()) as JobPayload
    const id = Math.max(0, ...jobs.map((job) => job.id)) + 1
    const job = sample(id, payload.title, 1, 'DRAFT', [], {
      ...fromPayload(payload),
      recruiterId: payload.recruiterId ?? currentUser.id,
      createdAt: new Date().toISOString(),
    })
    jobs = [...jobs, job]
    return ok(job, 'Job requisition has been saved as draft.', 201)
  }),
  http.put(`${API}/jobs/:id`, async ({ params, request }) => {
    const job = findJob(params.id)
    if (!job) return fail(404, 'Job not found')
    const payload = (await request.json()) as JobPayload
    if (payload.version !== undefined && payload.version !== job.version) {
      return fail(409, 'This job was changed by someone else. Reload it and try again.')
    }
    if (payload.positionsCount < job.hiredCount) {
      return fail(409, `The number of openings cannot be lower than ${job.hiredCount} (hired and sent offers).`, { rule: 'JOB_R10', hired: job.hiredCount })
    }
    return ok(putJob(job, fromPayload(payload)))
  }),
  http.delete(`${API}/jobs/:id`, ({ params }) => {
    const job = findJob(params.id)
    if (!job) return fail(404, 'Job not found')
    if (job.status !== 'DRAFT' || job.applicationCount > 0) return fail(409, 'Only draft jobs without applications can be deleted.', { rule: 'JOB_R7' })
    jobs = jobs.filter((item) => item !== job)
    return new HttpResponse(null, { status: 204 })
  }),
  http.post(`${API}/jobs/:id/:action`, async ({ params, request }) => {
    const job = findJob(params.id)
    if (!job) return fail(404, 'Job not found')
    const body = (await request.json().catch(() => null)) as { reason?: string } | null
    const result = perform(job, params.action as JobAction, body?.reason)
    return 'rule' in result ? fail(409, result.message, { rule: result.rule }) : ok(result)
  }),
]
