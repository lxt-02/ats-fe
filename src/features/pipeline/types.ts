/** Shapes of core-service's candidate pipeline and interview modules. */

export const STAGES = {
  NEW: 'Mới',
  CV_SCREENING: 'Sàng lọc CV',
  CV_PASSED: 'Đạt vòng CV',
  TECHNICAL_INTERVIEW: 'Phỏng vấn kỹ thuật',
  TECH_PASSED: 'Đạt kỹ thuật',
  HM_INTERVIEW: 'PV trưởng bộ phận',
  OFFERED: 'Mời nhận việc',
  HIRED: 'Đã tuyển',
  OFFER_DECLINED: 'Từ chối nhận việc',
  TRANSFERRED: 'Đã chuyển tin',
  REJECTED: 'Đã loại',
} as const

export type Stage = keyof typeof STAGES
export type ParseStatus = 'PENDING' | 'PARSED' | 'PARTIAL' | 'FAILED'
export type NoteType = 'PRE_SCREEN' | 'INTERVIEW'
export type Round = 'TECHNICAL' | 'HIRING_MANAGER'

export interface BoardCard {
  applicationId: number
  code: string
  candidateId: number
  candidateName: string | null
  candidateEmail: string | null
  appliedAt: string
  statusChangedAt: string
  cvParseStatus: ParseStatus | null
  notesCount: number
  transferred: boolean
}

export interface BoardColumn {
  stageId: number
  status: Stage
  name: string
  color: string | null
  count: number
  cards: BoardCard[]
}

export interface Board {
  jobId: number
  jobTitle: string
  total: number
  columns: BoardColumn[]
}

export interface Note {
  id: number
  authorId: number
  type: NoteType
  content: string
  createdAt: string
}

export interface ApplicationDetail {
  id: number
  code: string
  jobId: number
  jobTitle: string
  candidateId: number
  candidateName: string | null
  candidateEmail: string | null
  candidatePhone: string | null
  cvId: number | null
  status: Stage
  stageName: string
  coverLetter: string | null
  source: string | null
  referralCode: string | null
  appliedAt: string
  transferredFromId: number | null
  hiringDecision: { approved: boolean; team: { id: number; name: string | null } | null; comment: string | null; decidedAt: string } | null
  /** Moves the recruiter may make by hand; the others follow from interviews and decisions. */
  allowedMoves: Stage[]
  canTransfer: boolean
  canReopen: boolean
  canDecide: boolean
  transitions: { fromStatus: Stage | null; toStatus: Stage; note: string | null; movedBy: string | null; movedAt: string }[]
  notes: Note[]
}

export interface Interview {
  id: number
  applicationId: number
  round: Round
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED'
  scheduledAt: string
  durationMinutes: number
  location: string | null
  interviewer: { name: string; email: string; userId: number | null }
  templateId: number | null
  notes: { result: 'PASS' | 'FAIL' | null; score: number | null; comments: string | null; fileName: string | null } | null
  cancelReason: string | null
}

export interface ScheduleRequest {
  round: Round
  candidates: { applicationId: number; scheduledAt: string }[]
  durationMinutes: number
  location?: string
  interviewerName?: string
  interviewerEmail?: string
  hiringManagerId?: number
  templateId?: number
}
