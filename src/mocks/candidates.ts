import { http, HttpResponse, type HttpHandler } from 'msw'
import { API, fail, ok, page } from './identity'
import { findJob, skills } from './jobs'
import { addApplication, addCandidate, applications, candidates, newId, now, type StoredCandidate } from './recruiting-data'

/** In-memory stand-in for the candidate module of core-service. */

const findCandidate = (id: unknown) => candidates.find((item) => item.id === Number(id))

const profile = (candidate: StoredCandidate) => ({
  ...candidate,
  applications: applications.flatMap((item) => {
    const job = findJob(item.jobId)
    return job && item.candidateId === candidate.id ? [{ ...item, jobTitle: job.title }] : []
  }),
})

export const candidateHandlers: HttpHandler[] = [
  http.get(`${API}/candidates`, ({ request }) => {
    const query = new URL(request.url).searchParams
    const keyword = (query.get('keyword') ?? '').toLowerCase()
    const skillIds = (query.get('skillIds') ?? '').split(',').filter(Boolean).map(Number)
    const matches = (name: string, value: unknown) => !query.get(name) || query.get(name) === String(value)
    const items = candidates
      .map((candidate) => ({ candidate, mine: applications.filter((item) => item.candidateId === candidate.id) }))
      .filter(
        ({ candidate, mine }) =>
          [candidate.fullName, candidate.email, ...candidate.skills.map((skill) => skill.name)].join(' ').toLowerCase().includes(keyword) &&
          skillIds.every((id) => candidate.skills.some((skill) => skill.id === id)) &&
          matches('parseStatus', candidate.cvs[0].parseStatus) &&
          matches('duplicate', candidate.duplicate) &&
          (!query.get('jobId') || mine.some((item) => item.jobId === Number(query.get('jobId')))),
      )
      .map(({ candidate, mine }) => ({
        ...candidate,
        skills: candidate.skills.map((skill) => skill.name),
        latestCv: candidate.cvs[0],
        applicationCount: mine.length,
      }))
      .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
    return ok(page(items, Number(query.get('page')), Number(query.get('size'))))
  }),
  http.post(`${API}/candidates/import`, async ({ request }) => {
    const form = await request.formData()
    if (form.get('candidatesAgreed') !== 'true') return fail(400, 'Please confirm that the candidates have agreed.')
    const jobId = Number(form.get('jobId'))
    const results = (form.getAll('files') as File[]).map((file) => {
      const id = newId()
      addCandidate(id, file.name.replace(/\.\w+$/, ''), `import${id}@example.com`, null, 'IMPORT', [], file.name, file.size)
      if (jobId) addApplication(id, jobId, id, 'NEW', 'IMPORT', { appliedAt: now() })
      return { fileName: file.name, success: true, candidateId: id, message: null }
    })
    return ok({ imported: results.length, failed: 0, results })
  }),
  http.get(`${API}/candidates/:id`, ({ params }) => {
    const candidate = findCandidate(params.id)
    return candidate ? ok(profile(candidate)) : fail(404, 'Candidate not found')
  }),
  http.put(`${API}/candidates/:id`, async ({ params, request }) => {
    const candidate = findCandidate(params.id)
    if (!candidate) return fail(404, 'Candidate not found')
    const { skillIds, ...fields } = (await request.json()) as { skillIds: number[]; email: string | null }
    if (fields.email && candidates.some((item) => item !== candidate && item.email === fields.email)) {
      return fail(409, 'Another candidate already uses this email address.')
    }
    Object.assign(candidate, fields, { skills: skills.filter((skill) => skillIds.includes(skill.id)) })
    return ok(profile(candidate))
  }),
  http.post(`${API}/candidates/:id/cvs/:cvId/parse`, ({ params }) => ok(findCandidate(params.id)?.cvs[0])),
  // A new tab does not reach the mock server.
  http.post(`${API}/candidates/:id/cvs/:cvId/link`, () => ok({ url: URL.createObjectURL(new Blob(['Sample CV'], { type: 'text/plain' })), expiresAt: now() })),
  http.get(`${API}/candidates/:id/cvs/:cvId/file`, () => new HttpResponse('Sample file')),
]
