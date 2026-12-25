import { http, HttpResponse, type HttpHandler } from 'msw'
import { planMove } from '@/features/pipeline/moves'
import { STAGES, type ApplicationDetail, type Interview, type Note, type ScheduleRequest, type Stage } from '@/features/pipeline/types'
import { API, currentUser, fail, ok, page, users } from './identity'
import { departments, findJob, putJob } from './jobs'
import { answerSentOffer } from './offers'
import { addApplication, applications, candidates, interviews, moveTo, newId, now, type StoredApplication } from './recruiting-data'

/** In-memory stand-in for the pipeline and interview modules of core-service, with their main rules. */

const COLORS: Record<Stage, string> = {
  NEW: '#6366f1',
  CV_SCREENING: '#0ea5e9',
  CV_PASSED: '#14b8a6',
  TECHNICAL_INTERVIEW: '#8b5cf6',
  TECH_PASSED: '#22c55e',
  HM_INTERVIEW: '#f59e0b',
  OFFERED: '#3b82f6',
  HIRED: '#059669',
  OFFER_DECLINED: '#94a3b8',
  TRANSFERRED: '#64748b',
  REJECTED: '#ef4444',
}
const stages = Object.keys(STAGES) as Stage[]

const isManager = () => currentUser.role === 'HIRING_MANAGER'
const findApplication = (id: unknown) => applications.find((item) => item.id === Number(id) && findJob(item.jobId))
const findInterview = (id: unknown) => interviews.find((item) => item.id === Number(id))
const refuse = (rule: string, message: string) => fail(409, message, { rule })
const notFound = () => fail(404, 'Application not found')

function detail(application: StoredApplication): ApplicationDetail {
  const candidate = candidates.find((item) => item.id === application.candidateId)!
  const { status } = application
  const recruiter = !isManager()
  return {
    ...application,
    jobTitle: findJob(application.jobId)!.title,
    candidateName: candidate.fullName,
    candidateEmail: candidate.email,
    candidatePhone: candidate.phone,
    stageName: STAGES[status],
    allowedMoves: stages.filter((to) => {
      const plan = planMove(status, to, !recruiter)
      return 'action' in plan && plan.action.type === 'move'
    }),
    canTransfer: recruiter && (status === 'NEW' || status === 'CV_SCREENING'),
    canReopen: recruiter && (status === 'REJECTED' || status === 'OFFER_DECLINED'),
    canDecide: status === 'HM_INTERVIEW' && isManager(),
  }
}

export const pipelineHandlers: HttpHandler[] = [
  http.get(`${API}/pipeline/board`, ({ request }) => {
    const job = findJob(new URL(request.url).searchParams.get('jobId'))
    if (!job) return fail(404, 'Job not found')
    const mine = applications.filter((item) => item.jobId === job.id).map(detail)
    const columns = stages.map((status, index) => {
      const cards = mine
        .filter((item) => item.status === status)
        .map((item) => ({
          applicationId: item.id,
          code: item.code,
          candidateId: item.candidateId,
          candidateName: item.candidateName,
          candidateEmail: item.candidateEmail,
          appliedAt: item.appliedAt,
          statusChangedAt: item.transitions.at(-1)!.movedAt,
          cvParseStatus: 'PARSED',
          notesCount: item.notes.length,
          transferred: item.transferredFromId !== null,
        }))
      return { stageId: index + 1, status, name: STAGES[status], color: COLORS[status], count: cards.length, cards }
    })
    return ok({ jobId: job.id, jobTitle: job.title, total: mine.length, columns })
  }),
  http.get(`${API}/applications/:id`, ({ params }) => {
    const application = findApplication(params.id)
    return application ? ok(detail(application)) : notFound()
  }),
  http.post(`${API}/applications/:id/move`, async ({ params, request }) => {
    const application = findApplication(params.id)
    if (!application) return notFound()
    const { toStatus, note } = (await request.json()) as { toStatus: Stage; note?: string }
    if (!detail(application).allowedMoves.includes(toStatus)) {
      return refuse('APPLICATION_R3', `Cannot move the candidate from ${application.status} to ${toStatus}.`)
    }
    if (toStatus === 'HIRED') {
      const job = findJob(application.jobId)!
      if (job.hiredCount >= job.positionsCount) return refuse('JOB_R9', `All ${job.positionsCount} openings of this job are filled.`)
      if (!answerSentOffer(application.id, true)) return refuse('OFFER_R10', 'There is no sent and valid offer to accept. Only Offer Declined can be recorded.')
      const hiredCount = job.hiredCount + 1
      putJob(findJob(job.id)!, { hiredCount, ...(hiredCount === job.positionsCount && { status: 'CLOSED', closedAt: now() }) })
    }
    if (toStatus === 'OFFER_DECLINED') answerSentOffer(application.id, false)
    moveTo(application, toStatus, note)
    return ok(detail(application))
  }),
  http.post(`${API}/applications/:id/reopen`, async ({ params, request }) => {
    const application = findApplication(params.id)
    if (!application) return notFound()
    const { note } = (await request.json()) as { note?: string }
    moveTo(application, application.transitions.at(-1)!.fromStatus!, note)
    return ok(detail(application))
  }),
  http.post(`${API}/applications/:id/transfer`, async ({ params, request }) => {
    const application = findApplication(params.id)
    if (!application) return notFound()
    const { targetJobId, note } = (await request.json()) as { targetJobId: number; note?: string }
    moveTo(application, 'TRANSFERRED', note)
    const target = addApplication(newId(), targetJobId, application.candidateId, 'NEW', application.source, { transferredFromId: application.id, appliedAt: now() })
    return ok({ targetApplicationId: target.id })
  }),
  http.post(`${API}/applications/:id/hm-decision`, async ({ params, request }) => {
    const application = findApplication(params.id)
    if (!application) return notFound()
    if (!detail(application).canDecide) return fail(403, 'Only the hiring manager of this job can decide')
    const { decision, teamId, comment } = (await request.json()) as { decision: string; teamId?: number; comment?: string }
    const approved = decision === 'APPROVE'
    application.hiringDecision = { approved, team: departments.find((item) => item.id === teamId) ?? null, comment: comment ?? null, decidedAt: now() }
    moveTo(application, approved ? 'OFFERED' : 'REJECTED', comment)
    return ok(detail(application))
  }),
  http.post(`${API}/applications/:id/notes`, async ({ params, request }) => {
    const application = findApplication(params.id)
    if (!application) return notFound()
    const note: Note = { ...((await request.json()) as Pick<Note, 'type' | 'content'>), id: newId(), authorId: currentUser.id, createdAt: now() }
    application.notes = [...application.notes, note]
    return ok(note, undefined, 201)
  }),

  http.get(`${API}/interview-templates`, () => ok([{ id: 1, name: 'Technical interview notes' }])),
  http.get(`${API}/interview-templates/:id/file`, () => new HttpResponse('Sample file')),
  http.get(`${API}/interviews/:id/notes/file`, () => new HttpResponse('Sample file')),
  http.get(`${API}/interviews`, ({ request }) => {
    const applicationId = Number(new URL(request.url).searchParams.get('applicationId'))
    return ok(page(interviews.filter((item) => item.applicationId === applicationId)))
  }),
  http.post(`${API}/interviews`, async ({ request }) => {
    const body = (await request.json()) as ScheduleRequest
    const { applicationId, scheduledAt } = body.candidates[0]
    const application = findApplication(applicationId)
    if (!application) return notFound()
    const start = Date.parse(scheduledAt)
    if (start <= Date.now()) return fail(400, 'The interview must be scheduled in the future.', { rule: 'INTERVIEW_R2' })

    const technical = body.round === 'TECHNICAL'
    const manager = users.find((user) => user.id === (body.hiringManagerId ?? findJob(application.jobId)!.hiringManagerId))
    if (!technical && !manager) return fail(400, 'Choose a hiring manager for this interview.')
    const interviewer = technical
      ? { name: body.interviewerName!, email: body.interviewerEmail!, userId: null }
      : { name: manager!.fullName, email: manager!.email, userId: manager!.id }
    const end = start + body.durationMinutes * 60_000
    const busy = interviews.some((item) => {
      const other = Date.parse(item.scheduledAt)
      return item.status === 'SCHEDULED' && item.interviewer.email === interviewer.email && start < other + item.durationMinutes * 60_000 && other < end
    })
    if (busy) return refuse('INTERVIEW_R12', 'The interviewer is busy at that time. Please choose another time.')

    const interview: Interview = {
      id: newId(),
      applicationId,
      round: body.round,
      status: 'SCHEDULED',
      scheduledAt: new Date(start).toISOString(),
      durationMinutes: body.durationMinutes,
      location: body.location ?? null,
      interviewer,
      templateId: technical ? (body.templateId ?? 1) : null,
      notes: null,
      cancelReason: null,
    }
    interviews.push(interview)
    const stage = technical ? 'TECHNICAL_INTERVIEW' : 'HM_INTERVIEW'
    if (application.status !== stage) moveTo(application, stage)
    return ok([interview], undefined, 201)
  }),
  http.put(`${API}/interviews/:id`, async ({ params, request }) => {
    const interview = findInterview(params.id)!
    const body = (await request.json()) as Pick<Interview, 'scheduledAt' | 'durationMinutes' | 'location'>
    return ok(Object.assign(interview, body, { scheduledAt: new Date(body.scheduledAt).toISOString() }))
  }),
  http.post(`${API}/interviews/:id/cancel`, async ({ params, request }) => {
    const { reason } = (await request.json()) as { reason?: string }
    return ok(Object.assign(findInterview(params.id)!, { status: 'CANCELLED', cancelReason: reason ?? null }))
  }),
  http.post(`${API}/interviews/:id/notes`, async ({ params, request }) => {
    const interview = findInterview(params.id)!
    const file = (await request.formData()).get('file') as File
    // The spreadsheet is not read here: a file name containing "fail" is a failed interview.
    const passed = !/fail/i.test(file.name)
    Object.assign(interview, { status: 'COMPLETED', notes: { result: passed ? 'PASS' : 'FAIL', score: passed ? 8 : 3, comments: null, fileName: file.name } })
    moveTo(findApplication(interview.applicationId)!, passed ? 'TECH_PASSED' : 'REJECTED', 'Technical interview result imported')
    return ok(interview)
  }),
]
