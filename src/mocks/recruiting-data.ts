import type { Candidate } from '@/features/candidates/api'
import { STAGES, type ApplicationDetail, type Interview, type Stage } from '@/features/pipeline/types'
import { currentUser, users } from './identity'
import { daysFromNow, skills } from './jobs'

/** Sample candidates, applications and interviews. What the API derives on reading is not stored. */

export type StoredCandidate = Omit<Candidate, 'applications'> & { createdAt: string }
export type StoredApplication = Omit<
  ApplicationDetail,
  'jobTitle' | 'candidateName' | 'candidateEmail' | 'candidatePhone' | 'stageName' | 'allowedMoves' | 'canTransfer' | 'canReopen' | 'canDecide'
>

export let candidates: StoredCandidate[] = []
export let applications: StoredApplication[] = []
export let interviews: Interview[] = []

let lastId = 100
export const newId = () => ++lastId
export const now = () => new Date().toISOString()

export function addCandidate(id: number, fullName: string, email: string, phone: string | null, source: string, skillIds: number[], fileName: string, sizeBytes = 240_000) {
  const candidate: StoredCandidate = {
    id,
    fullName,
    email,
    phone,
    source,
    duplicate: false,
    duplicateOfId: null,
    skills: skillIds.map((skillId) => skills[skillId - 1]),
    experienceYears: 4,
    cvs: [
      {
        id,
        fileName,
        sizeBytes,
        parseStatus: 'PARSED',
        parseMessage: null,
        parsedData: { education: ['Bachelor of Software Engineering'], experience: ['Software Developer, 2022 - Present', 'Junior Developer, 2020 - 2022'] },
        uploadedAt: now(),
      },
    ],
    createdAt: id > 100 ? now() : daysFromNow(-id),
  }
  candidates.push(candidate)
  return candidate
}

export function moveTo(application: StoredApplication, to: Stage, note: string | null = null) {
  application.transitions = [
    ...application.transitions,
    { fromStatus: application.status, toStatus: to, note, movedBy: String(currentUser.id), movedAt: now() },
  ]
  application.status = to
}

const stages = Object.keys(STAGES) as Stage[]

export function addApplication(id: number, jobId: number, candidateId: number, status: Stage, source: string | null, extra: Partial<StoredApplication> = {}) {
  const main = stages.slice(0, stages.indexOf('OFFER_DECLINED'))
  const reached: Stage[] = main.includes(status) ? main.slice(0, main.indexOf(status) + 1) : ['NEW', 'CV_SCREENING', status]
  const appliedAt = extra.appliedAt ?? daysFromNow(-20)
  const application: StoredApplication = {
    id,
    code: `APP-2026-${String(id).padStart(5, '0')}`,
    jobId,
    candidateId,
    cvId: candidateId,
    status,
    coverLetter: null,
    source,
    referralCode: null,
    appliedAt,
    transferredFromId: null,
    hiringDecision: null,
    transitions: reached.map((stage, index) => ({
      fromStatus: reached[index - 1] ?? null,
      toStatus: stage,
      note: null,
      movedBy: index === 0 ? 'system' : '2',
      movedAt: index === 0 ? appliedAt : daysFromNow(-20 + index * 2),
    })),
    notes: [],
    ...extra,
  }
  applications.push(application)
  return application
}

function addInterview(id: number, applicationId: number, extra: Partial<Interview> = {}) {
  interviews.push({
    id,
    applicationId,
    round: 'TECHNICAL',
    status: 'SCHEDULED',
    scheduledAt: daysFromNow(2),
    durationMinutes: 60,
    location: 'https://meet.example.com/ats',
    interviewer: { name: 'Sample Interviewer', email: 'interviewer@example.com', userId: null },
    templateId: 1,
    notes: null,
    cancelReason: null,
    ...extra,
  })
}

export function resetRecruiting() {
  candidates = []
  applications = []
  interviews = []
  addCandidate(1, 'Candidate One', 'one@example.com', '+84 900 000 001', 'LINKEDIN', [1, 2, 3], 'candidate-one.pdf')
  addCandidate(2, 'Candidate Two', 'two@example.com', '+84 900 000 002', 'TOPCV', [1, 6], 'candidate-two.docx')
  addCandidate(3, 'Candidate Three', 'three@example.com', null, 'VIETNAMWORKS', [1, 4], 'candidate-three.pdf')
  addCandidate(4, 'Candidate Four', 'four@example.com', '+84 900 000 004', 'EMPLOYEE_REFERRAL', [1, 2, 6, 7], 'candidate-four.pdf')
  addCandidate(5, 'Candidate Five', 'five@example.com', '+84 900 000 005', 'LINKEDIN', [1, 11], 'candidate-five.pdf')
  addCandidate(6, 'Candidate Six', 'six@example.com', null, 'JOB_FAIR', [2, 3], 'candidate-six.docx')
  addCandidate(7, 'Candidate Seven', 'seven@example.com', '+84 900 000 007', 'COMPANY_WEBSITE', [1, 2], 'candidate-seven.pdf')
  const partial = addCandidate(8, 'Candidate Eight', 'eight@example.com', null, 'IMPORT', [], 'candidate-eight.pdf')
  Object.assign(partial.cvs[0], { parseStatus: 'PARTIAL', parseMessage: 'CV was partially parsed. The following fields could not be extracted: phone, skills. Please review and complete manually.', parsedData: null })

  addApplication(1, 1, 1, 'NEW', 'LINKEDIN', { coverLetter: 'I would like to work on your backend services.' })
  addApplication(2, 1, 2, 'CV_SCREENING', 'TOPCV')
  addApplication(3, 1, 3, 'CV_PASSED', 'VIETNAMWORKS')
  addApplication(4, 1, 4, 'TECHNICAL_INTERVIEW', 'EMPLOYEE_REFERRAL', {
    notes: [{ id: 1, authorId: 2, type: 'PRE_SCREEN', content: 'Clear communication and relevant Spring Boot experience.', createdAt: daysFromNow(-15) }],
  })
  addApplication(5, 1, 5, 'HM_INTERVIEW', 'LINKEDIN')
  addApplication(6, 1, 6, 'REJECTED', 'JOB_FAIR')
  addApplication(7, 1, 7, 'OFFERED', 'COMPANY_WEBSITE')

  addInterview(1, 4)
  addInterview(2, 5, {
    status: 'COMPLETED',
    scheduledAt: daysFromNow(-6),
    notes: { result: 'PASS', score: 8, comments: 'Solid system design.', fileName: 'interview-notes.xlsx' },
  })
  addInterview(3, 5, { round: 'HIRING_MANAGER', templateId: null, interviewer: { name: users[2].fullName, email: users[2].email, userId: 3 } })
}
resetRecruiting()
