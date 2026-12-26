import { http, HttpResponse, type HttpHandler } from 'msw'
import type { Job } from '@/features/jobs/types'
import { API, fail, ok, page } from './identity'
import { departments, jobs } from './jobs'
import { addApplication, addCandidate, applications, candidates, newId, now } from './recruiting-data'

/** In-memory stand-in for the public Career Site endpoints. */

let alertConfirmed = false
export const resetAlerts = () => void (alertConfirmed = false)

const published = () => jobs.filter((job) => job.status === 'PUBLISHED')
const plainText = (html: string | null) =>
  (html ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const publicJob = ({ id, title, department, location, employmentType, skills, deadline, publishedAt }: Job) => ({
  id,
  title,
  department,
  location,
  employmentType,
  skills: skills.map((skill) => skill.name),
  deadline,
  publishedAt: publishedAt!,
})

const NOTICE = {
  version: '1.0',
  content: 'Sample privacy notice.\n\nWe use your contact details and CV to assess your application. You can ask us for a copy or the erasure of your data at any time.',
}

export const careerHandlers: HttpHandler[] = [
  http.get(`${API}/public/privacy-notice`, () => ok(NOTICE)),
  http.get(`${API}/public/jobs`, ({ request }) => {
    const query = new URL(request.url).searchParams
    const keyword = (query.get('keyword') ?? '').toLowerCase()
    const matches = (name: string, value: unknown) => !query.get(name) || query.get(name) === String(value)
    const items = published()
      .filter((job) => matches('departmentId', job.department?.id) && matches('location', job.location) && matches('employmentType', job.employmentType))
      .map((job) => ({ ...publicJob(job), excerpt: plainText(job.description) }))
      .filter((job) => [job.title, job.excerpt, ...job.skills].join(' ').toLowerCase().includes(keyword))
    const sort = query.get('sort')
    items.sort((a, b) => (sort?.startsWith('TITLE') ? a.title.localeCompare(b.title) : b.publishedAt.localeCompare(a.publishedAt)))
    if (sort === 'OLDEST' || sort === 'TITLE_DESC') items.reverse()
    return ok(page(items, Number(query.get('page')), Number(query.get('size'))))
  }),
  http.get(`${API}/public/jobs/filters`, () =>
    ok({
      departments: departments.filter((item) => published().some((job) => job.department?.id === item.id)),
      locations: [...new Set(published().map((job) => job.location))],
      employmentTypes: [...new Set(published().map((job) => job.employmentType))],
    }),
  ),
  http.get(`${API}/public/jobs/:id`, ({ params }) => {
    const job = published().find((item) => item.id === Number(params.id))
    if (!job) return fail(404, 'Job not found')
    const { description, salaryMin, salaryMax, salaryCurrency } = job
    return ok({ ...publicJob(job), description, salaryMin, salaryMax, salaryCurrency, deadlineApproaching: false, acceptingApplications: true })
  }),
  http.post(`${API}/public/jobs/:id/applications`, async ({ params, request }) => {
    const form = await request.formData()
    const text = (name: string) => (form.get(name) as string | null) || null
    if (text('privacyConsent') !== 'true') return fail(400, 'Please agree to the privacy notice.', { rule: 'PRIVACY_R1' })
    const jobId = Number(params.id)
    const email = text('email')!.toLowerCase()
    const known = candidates.find((item) => item.email === email)
    if (known && applications.some((item) => item.candidateId === known.id && item.jobId === jobId)) {
      return fail(409, 'You have already applied for this position with this email address.', { rule: 'APPLICATION_R1' })
    }
    const cv = form.get('cv') as File
    const id = newId()
    const candidate = known ?? addCandidate(id, text('fullName')!, email, text('phone'), text('source') ?? 'COMPANY_WEBSITE', [], cv.name, cv.size)
    const { code } = addApplication(id, jobId, candidate.id, 'NEW', text('source'), { coverLetter: text('coverLetter'), referralCode: text('referralCode'), appliedAt: now() })
    return ok({ applicationId: id, applicationCode: code }, undefined, 201)
  }),
  http.post(`${API}/public/job-alerts`, () => ok(null, 'Please check your email and confirm that you want these messages.', 202)),
  http.get(`${API}/public/job-alerts/:token`, () => ok({ email: 'candidate@example.com', keyword: 'engineer', departmentName: 'Engineering', location: null, active: alertConfirmed })),
  http.post(`${API}/public/job-alerts/:token/confirm`, () => {
    alertConfirmed = true
    return ok(null)
  }),
  http.delete(`${API}/public/job-alerts/:token`, () => {
    alertConfirmed = false
    return new HttpResponse(null, { status: 204 })
  }),
]
