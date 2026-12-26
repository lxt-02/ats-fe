import { http, HttpResponse, type HttpHandler } from 'msw'
import type { Booking, Invitation, Slot, SlotPlan } from '@/features/interviews/api'
import type { Interview, Round } from '@/features/pipeline/types'
import { API, fail, ok, page, users } from './identity'
import { findJob } from './jobs'
import { applications, candidates, interviews, moveTo, newId, now } from './recruiting-data'

/** In-memory stand-in for the interview list, booking slots and invitations of core-service. The link token is the invitation id. */

type StoredSlot = Slot & { jobId: number }
type StoredInvitation = Invitation & { jobId: number; interviewId: number | null }

let slots: StoredSlot[] = []
let invitations: StoredInvitation[] = []

export function resetInterviews() {
  slots = []
  invitations = []
}

const refuse = (rule: string, message: string) => fail(409, message, { rule })
const candidateOf = (applicationId: number) => {
  const application = applications.find((item) => item.id === applicationId)!
  return { application, candidate: candidates.find((item) => item.id === application.candidateId)! }
}

function listItem(interview: Interview) {
  const { application, candidate } = candidateOf(interview.applicationId)
  return { ...interview, applicationCode: application.code, jobId: application.jobId, jobTitle: findJob(application.jobId)!.title, candidateId: candidate.id, candidateName: candidate.fullName }
}

/** Vietnam time, weekends left out */
function times({ from, to, dailyStart, dailyEnd, slotMinutes, breakMinutes }: SlotPlan) {
  const result = []
  for (let day = Date.parse(`${from}T00:00:00+07:00`); day <= Date.parse(`${to}T00:00:00+07:00`); day += 86_400_000) {
    const at = (time: string) => day + (Number(time.slice(0, 2)) * 60 + Number(time.slice(3))) * 60_000
    for (let start = at(dailyStart); start + slotMinutes * 60_000 <= at(dailyEnd); start += (slotMinutes + breakMinutes) * 60_000) {
      const startsAt = new Date(start).toISOString()
      const busy = slots.some((slot) => slot.startsAt === startsAt && slot.status !== 'CANCELLED')
      result.push({ startsAt, endsAt: new Date(start + slotMinutes * 60_000).toISOString(), available: !busy, selected: !busy, note: busy ? 'interviewer is busy' : null })
    }
  }
  return result
}

const openSlots = (jobId: number, round: Round) => slots.filter((slot) => slot.jobId === jobId && slot.round === round && slot.status === 'OPEN')
const findInvitation = (token: unknown) => invitations.find((item) => item.id === Number(token))
const slotOf = (invitation: StoredInvitation) => slots.find((slot) => slot.interviewId !== null && slot.interviewId === invitation.interviewId)

function bookingOf(invitation: StoredInvitation): Booking {
  const booked = slotOf(invitation)
  const canReschedule = !!booked && !invitation.rescheduled
  return {
    jobTitle: findJob(invitation.jobId)!.title,
    round: invitation.round,
    validUntil: invitation.expiresAt,
    interview: booked ? { startsAt: booked.startsAt, endsAt: booked.endsAt, location: booked.location, interviewerName: booked.interviewerName } : null,
    canReschedule,
    slots: !booked || canReschedule ? openSlots(invitation.jobId, invitation.round) : [],
  }
}

const byJobAndRound = <T extends { jobId: number; round: Round }>(items: T[], url: string) => {
  const query = new URL(url).searchParams
  return items.filter((item) => item.jobId === Number(query.get('jobId')) && item.round === query.get('round'))
}

export const interviewHandlers: HttpHandler[] = [
  http.get(`${API}/interviews`, ({ request }) => {
    const query = new URL(request.url).searchParams
    const matches = (name: string, value: unknown) => !query.get(name) || query.get(name) === String(value)
    const items = interviews
      .map(listItem)
      .filter((item) => matches('applicationId', item.applicationId) && matches('jobId', item.jobId) && matches('round', item.round) && matches('status', item.status) && matches('result', item.notes?.result))
    return ok(page(items, Number(query.get('page') ?? 1), Number(query.get('size') ?? 20)))
  }),
  http.get(`${API}/applications/assignments`, ({ request }) => {
    const jobId = new URL(request.url).searchParams.get('jobId')
    const approved = applications.filter((item) => (item.hiringDecision?.approved || item.status === 'OFFERED') && (!jobId || item.jobId === Number(jobId)))
    return ok(
      approved.map((item) => ({
        applicationId: item.id,
        code: item.code,
        jobId: item.jobId,
        jobTitle: findJob(item.jobId)!.title,
        candidateId: item.candidateId,
        candidateName: candidateOf(item.id).candidate.fullName,
        status: item.status,
        team: item.hiringDecision?.team ?? { id: 1, name: 'Engineering' },
        approvedBy: 3,
        approvedAt: item.hiringDecision?.decidedAt ?? now(),
        comment: item.hiringDecision?.comment ?? null,
      })),
    )
  }),
  http.get(`${API}/interview-slots`, ({ request }) => ok(byJobAndRound(slots, request.url))),
  http.post(`${API}/interview-slots/preview`, async ({ request }) => ok(times((await request.json()) as SlotPlan))),
  http.post(`${API}/interview-slots/:id/cancel`, ({ params }) => {
    Object.assign(slots.find((slot) => slot.id === Number(params.id))!, { status: 'CANCELLED' })
    return ok(null)
  }),
  http.post(`${API}/interview-slots`, async ({ request }) => {
    const body = (await request.json()) as { jobId: number; round: Round; interviewerName?: string; location: string; slotMinutes: number; startTimes: string[] }
    const manager = users.find((user) => user.id === findJob(body.jobId)!.hiringManagerId)
    const created = body.startTimes.map((startsAt) => ({
      id: newId(),
      jobId: body.jobId,
      round: body.round,
      interviewerName: body.interviewerName ?? manager!.fullName,
      startsAt,
      endsAt: new Date(Date.parse(startsAt) + body.slotMinutes * 60_000).toISOString(),
      location: body.location,
      status: 'OPEN',
      interviewId: null,
    }))
    slots.push(...created)
    return ok(created, undefined, 201)
  }),
  http.get(`${API}/interview-invitations`, ({ request }) => ok(byJobAndRound(invitations, request.url))),
  http.post(`${API}/interview-invitations`, async ({ request }) => {
    const { jobId, round, applicationIds } = (await request.json()) as { jobId: number; round: Round; applicationIds: number[] }
    const free = openSlots(jobId, round).length
    if (free === 0) return refuse('SLOT_R5', 'There are no open slots. Publish slots first.')
    invitations = invitations.filter((item) => !applicationIds.includes(item.applicationId))
    for (const applicationId of applicationIds) {
      invitations.push({
        id: newId(),
        jobId,
        round,
        applicationId,
        candidateName: candidateOf(applicationId).candidate.fullName,
        state: 'WAITING',
        expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
        rescheduled: false,
        invitedAt: now(),
        interviewId: null,
      })
    }
    return ok({ openSlots: free, warning: free < applicationIds.length ? 'There are 1 open slots for 2 candidates. Some candidates may not find a time.' : null })
  }),
  http.get(`${API}/public/interview-bookings/:token`, ({ params }) => {
    const invitation = findInvitation(params.token)
    return invitation ? ok(bookingOf(invitation)) : refuse('SLOT_R3', 'This invitation is no longer valid. Please contact the recruiter.')
  }),
  http.post(`${API}/public/interview-bookings/:token/none-suitable`, ({ params }) => {
    Object.assign(findInvitation(params.token)!, { state: 'UNSUITABLE' })
    return ok(null)
  }),
  http.post(`${API}/public/interview-bookings/:token`, async ({ params, request }) => {
    const invitation = findInvitation(params.token)!
    const { slotId } = (await request.json()) as { slotId: number }
    const slot = slots.find((item) => item.id === slotId && item.status === 'OPEN')
    if (!slot) return refuse('SLOT_R1', 'This time has just been taken. Please choose another one.')
    const earlier = slotOf(invitation)
    const booked = { scheduledAt: slot.startsAt, durationMinutes: (Date.parse(slot.endsAt) - Date.parse(slot.startsAt)) / 60_000, location: slot.location }
    if (earlier) {
      Object.assign(interviews.find((item) => item.id === invitation.interviewId)!, booked)
      Object.assign(earlier, { status: 'OPEN', interviewId: null })
      invitation.rescheduled = true
    } else {
      const id = newId()
      const technical = invitation.round === 'TECHNICAL'
      interviews.push({
        ...booked,
        id,
        applicationId: invitation.applicationId,
        round: invitation.round,
        status: 'SCHEDULED',
        interviewer: { name: slot.interviewerName, email: 'interviewer@example.com', userId: null },
        templateId: technical ? 1 : null,
        notes: null,
        cancelReason: null,
      })
      moveTo(candidateOf(invitation.applicationId).application, technical ? 'TECHNICAL_INTERVIEW' : 'HM_INTERVIEW')
      Object.assign(invitation, { interviewId: id, state: 'BOOKED' })
    }
    Object.assign(slot, { status: 'BOOKED', interviewId: invitation.interviewId })
    return ok(bookingOf(invitation))
  }),
  http.get(`${API}/interview-templates/:id/file`, () => new HttpResponse('Sample file')),
]
