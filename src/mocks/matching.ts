import { http, type HttpHandler } from 'msw'
import type { Match } from '@/features/matching/api'
import type { Job } from '@/features/jobs/types'
import { API, fail, ok, page } from './identity'
import { findJob } from './jobs'
import { applications, candidates, now, type StoredCandidate } from './recruiting-data'

/** In-memory stand-in for the matching module of core-service: only required skills count here. */

const invited = new Map<string, string>()

function match(job: Job, candidate: StoredCandidate): Match {
  const has = (name: string) => candidate.skills.some((skill) => skill.name === name)
  const names = job.skills.map((skill) => skill.name)
  const matchedSkills = names.filter(has)
  const score = Math.round((matchedSkills.length / names.length) * 100)
  return {
    score,
    incomplete: false,
    parts: [{ type: 'REQUIRED_SKILLS', weight: 100, points: score }],
    matchedSkills,
    missingSkills: names.filter((name) => !has(name)),
    experienceYears: candidate.experienceYears,
    minExperienceYears: 0,
  }
}

const byScore = (a: { match: Match }, b: { match: Match }) => b.match.score - a.match.score

export const matchingHandlers: HttpHandler[] = [
  http.get(`${API}/jobs/:id/ranked-applications`, ({ params, request }) => {
    const job = findJob(params.id)
    if (!job) return fail(404, 'Job not found')
    const items = applications
      .filter((item) => item.jobId === job.id)
      .map((item) => {
        const candidate = candidates.find(({ id }) => id === item.candidateId)!
        return { applicationId: item.id, applicationCode: item.code, candidateId: candidate.id, candidateName: candidate.fullName, status: item.status, calculating: false, match: match(job, candidate) }
      })
      .toSorted(byScore)
    return ok(page(items, Number(new URL(request.url).searchParams.get('page') ?? 1), 20))
  }),
  http.get(`${API}/jobs/:id/past-candidates`, ({ params }) => {
    const job = findJob(params.id)
    if (!job) return fail(404, 'Job not found')
    const applied = new Set(applications.filter((item) => item.jobId === job.id).map((item) => item.candidateId))
    return ok(
      candidates
        .filter((candidate) => !applied.has(candidate.id))
        .map((candidate) => ({ candidateId: candidate.id, candidateName: candidate.fullName, match: match(job, candidate), invitedAt: invited.get(`${job.id}:${candidate.id}`) ?? null, invitedElsewhereAt: null }))
        .filter((item) => item.match.score > 0)
        .toSorted(byScore),
    )
  }),
  http.post(`${API}/jobs/:id/past-candidates/invitations`, async ({ params, request }) => {
    const { candidateIds } = (await request.json()) as { candidateIds: number[] }
    for (const id of candidateIds) invited.set(`${Number(params.id)}:${id}`, now())
    return ok({ invited: candidateIds.length }, undefined, 201)
  }),
]
