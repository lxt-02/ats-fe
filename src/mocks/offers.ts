import { http, type HttpHandler } from 'msw'
import type { Offer, OfferStatus, OfferTerms, PublicOffer } from '@/features/offers/api'
import { API, currentUser, fail, ok, users } from './identity'
import { daysFromNow, findJob, putJob } from './jobs'
import { applications, candidates, moveTo, newId, now } from './recruiting-data'

/** In-memory stand-in for the offer module of core-service. The token of an email link is the offer id. */

let offers: Offer[] = []
export function resetOffers() {
  offers = []
}

const newestFirst = (applicationId: number) => offers.filter((offer) => offer.applicationId === applicationId).toReversed()
const refuse = (rule: string, message: string) => fail(409, message, { rule })
const jobSalary = (jobId: number) => {
  const job = findJob(jobId)!
  return { min: job.salaryMin, max: job.salaryMax, currency: job.salaryCurrency }
}

function requiredApprovals(jobId: number, baseSalary: number) {
  const steps = [{ level: 1, role: 'HIRING_MANAGER' as const, reason: 'Hiring manager of the job' }]
  const { max } = jobSalary(jobId)
  return max !== null && baseSalary > max ? [...steps, { level: 2, role: 'HR_DIRECTOR' as const, reason: 'Salary is above the job maximum' }] : steps
}

function draft(applicationId: number, terms: OfferTerms): Offer {
  const application = applications.find((item) => item.id === applicationId)!
  const offer: Offer = {
    ...terms,
    id: newId(),
    applicationId,
    jobId: application.jobId,
    jobTitle: findJob(application.jobId)!.title,
    candidateName: candidates.find((item) => item.id === application.candidateId)!.fullName,
    team: application.hiringDecision?.team ?? null,
    versionNo: newestFirst(applicationId).length + 1,
    status: 'DRAFT',
    jobSalary: jobSalary(application.jobId),
    approvals: [],
    sentAt: null,
    expiresAt: null,
    closeReason: null,
    version: 0,
  }
  offers.push(offer)
  return offer
}

const setStatus = (offer: Offer, status: OfferStatus, extra: Partial<Offer> = {}) => Object.assign(offer, { status, version: offer.version + 1, ...extra })
const terms = ({ baseSalary, currency, startDate, validityDays, candidateNotes, internalNotes }: OfferTerms) => ({ baseSalary, currency, startDate, validityDays, candidateNotes, internalNotes })

function hold(jobId: number, change: number) {
  const job = findJob(jobId)!
  putJob(job, { reservedCount: job.reservedCount + change })
}

/** Used by the move endpoint too: a hire needs a sent offer. */
export function answerSentOffer(applicationId: number, accepted: boolean) {
  const offer = offers.find((item) => item.applicationId === applicationId && item.status === 'SENT')
  if (!offer) return false
  setStatus(offer, accepted ? 'ACCEPTED' : 'DECLINED')
  hold(offer.jobId, -1)
  return true
}

const publicView = (offer: Offer): PublicOffer => ({
  candidateName: offer.candidateName,
  jobTitle: offer.jobTitle,
  team: offer.team?.name ?? null,
  baseSalary: offer.baseSalary!,
  currency: offer.currency!,
  startDate: offer.startDate!,
  expiresAt: offer.expiresAt!,
  notes: offer.candidateNotes,
  answer: offer.status === 'ACCEPTED' || offer.status === 'DECLINED' ? offer.status : null,
})

const byId = (id: unknown) => offers.find((offer) => offer.id === Number(id))
const missing = () => fail(404, 'Offer not found')

async function decide(offer: Offer | undefined, request: Request) {
  if (!offer) return missing()
  const { decision, comment } = (await request.json()) as { decision: string; comment?: string }
  const step = offer.approvals.find((item) => !item.decidedAt)!
  Object.assign(step, { decision: decision === 'APPROVE' ? 'APPROVED' : 'REJECTED', comment: comment ?? null, decidedAt: now() })
  if (decision !== 'APPROVE') return ok(setStatus(offer, 'DRAFT'))
  return ok(offer.approvals.some((item) => !item.decidedAt) ? offer : setStatus(offer, 'APPROVED'))
}

export const offerHandlers: HttpHandler[] = [
  http.get(`${API}/applications/:id/offers`, ({ params }) => ok(newestFirst(Number(params.id)))),
  http.get(`${API}/applications/:id/offers/form`, ({ params }) => {
    const application = applications.find((item) => item.id === Number(params.id))!
    return ok({ team: application.hiringDecision?.team ?? null, currency: findJob(application.jobId)!.salaryCurrency, validityDays: 5, jobSalary: jobSalary(application.jobId) })
  }),
  http.post(`${API}/applications/:id/offers/required-approvals`, async ({ params, request }) => {
    const { baseSalary } = (await request.json()) as { baseSalary: number }
    return ok(requiredApprovals(applications.find((item) => item.id === Number(params.id))!.jobId, baseSalary))
  }),
  http.post(`${API}/applications/:id/offers`, async ({ params, request }) => ok(draft(Number(params.id), terms((await request.json()) as OfferTerms)), undefined, 201)),
  http.get(`${API}/offers/pending-approvals`, () => ok(offers.filter((offer) => offer.status === 'PENDING_APPROVAL' && findJob(offer.jobId)?.hiringManagerId === currentUser.id))),
  http.put(`${API}/offers/:id`, async ({ params, request }) => {
    const offer = byId(params.id)
    return offer ? ok(Object.assign(offer, terms((await request.json()) as OfferTerms), { version: offer.version + 1 })) : missing()
  }),
  http.post(`${API}/offers/:id/decision`, ({ params, request }) => decide(byId(params.id), request)),
  http.post(`${API}/public/offer-approvals/:token`, ({ params, request }) => decide(byId(params.token), request)),
  http.post(`${API}/offers/:id/:action`, async ({ params, request }) => {
    const offer = byId(params.id)
    if (!offer) return missing()
    switch (params.action) {
      case 'submit': {
        const steps = requiredApprovals(offer.jobId, offer.baseSalary!)
        const manager = users.find((user) => user.id === findJob(offer.jobId)!.hiringManagerId)!
        const approvals = steps.map((step) => ({
          ...step,
          submission: 1,
          approver: step.role === 'HIRING_MANAGER' ? manager.fullName : 'HR director',
          requestedAt: now(),
          decision: null,
          comment: null,
          decidedAt: null,
        }))
        return ok(setStatus(offer, 'PENDING_APPROVAL', { approvals }), `Offer has been submitted for approval. Approvers: ${approvals.map((step) => step.approver).join(', ')}.`)
      }
      case 'send': {
        const job = findJob(offer.jobId)!
        if (job.hiredCount + job.reservedCount >= job.positionsCount) return refuse('JOB_R9', `All ${job.positionsCount} openings of this job are filled or reserved.`)
        hold(job.id, 1)
        return ok(setStatus(offer, 'SENT', { sentAt: now(), expiresAt: daysFromNow(offer.validityDays!) }))
      }
      case 'revise':
        if (offer.status === 'SENT') hold(offer.jobId, -1)
        if (offer.status === 'SENT' || offer.status === 'APPROVED') setStatus(offer, 'WITHDRAWN', { closeReason: 'Replaced by a revised version' })
        return ok(draft(offer.applicationId, terms(offer)))
      default: {
        const { reason, closeApplication } = (await request.json()) as { reason?: string; closeApplication: boolean }
        if (offer.status === 'SENT') hold(offer.jobId, -1)
        if (closeApplication) moveTo(applications.find((item) => item.id === offer.applicationId)!, 'REJECTED', reason)
        return ok(setStatus(offer, 'WITHDRAWN', { closeReason: reason ?? null }))
      }
    }
  }),
  http.get(`${API}/public/offer-approvals/:token`, ({ params }) => {
    const offer = byId(params.token)
    return offer?.status === 'PENDING_APPROVAL' ? ok(offer) : refuse('OFFER_R5', 'This offer is no longer available. Please contact the recruiter for details.')
  }),
  http.get(`${API}/public/offers/:token`, ({ params }) => {
    const offer = byId(params.token)
    return offer && ['SENT', 'ACCEPTED', 'DECLINED'].includes(offer.status) ? ok(publicView(offer)) : refuse('OFFER_R5', 'This offer is no longer available. Please contact the recruiter for details.')
  }),
  http.post(`${API}/public/offers/:token`, async ({ params, request }) => {
    const offer = byId(params.token)
    const { accepted } = (await request.json()) as { accepted: boolean }
    if (!offer || !answerSentOffer(offer.applicationId, accepted)) return refuse('OFFER_R5', 'This offer is no longer available. Please contact the recruiter for details.')
    const job = findJob(offer.jobId)!
    if (accepted) putJob(job, { hiredCount: job.hiredCount + 1 })
    moveTo(applications.find((item) => item.id === offer.applicationId)!, accepted ? 'HIRED' : 'OFFER_DECLINED')
    return ok(publicView(offer))
  }),
]
