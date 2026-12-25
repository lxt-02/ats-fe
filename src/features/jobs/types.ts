/** Shapes of core-service's job module (com.ats.job.api.request / application.response). */

export const EMPLOYMENT_TYPES = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP'] as const
export const PRIORITIES = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const
export const CURRENCIES = ['VND', 'USD', 'EUR', 'JPY'] as const
export const JOB_STATUSES = ['PUBLISHED', 'DRAFT', 'PENDING_APPROVAL', 'CLOSED'] as const

export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number]
export type Priority = (typeof PRIORITIES)[number]
export type Currency = (typeof CURRENCIES)[number]
export type JobStatus = (typeof JOB_STATUSES)[number]

export type JobAction = 'submit' | 'approve' | 'reject' | 'publish' | 'unpublish' | 'close' | 'reopen'
export type BulkAction = 'PUBLISH' | 'CLOSE' | 'DELETE'

interface Ref {
  id: number
  name: string | null
}

export interface JobListItem {
  id: number
  title: string
  employmentType: EmploymentType | null
  department: Ref | null
  status: JobStatus
  priority: Priority
  applicationCount: number
  deadline: string | null
  publishedAt: string | null
  createdAt: string
  recruiterId: number
  hiringManagerId: number | null
}

export interface Job {
  id: number
  title: string
  department: Ref | null
  employmentType: EmploymentType | null
  location: string | null
  positionsCount: number
  hiredCount: number
  /** Openings held by offers that were sent. */
  reservedCount: number
  salaryMin: number | null
  salaryMax: number | null
  salaryCurrency: Currency | null
  description: string | null
  skills: { id: number; name: string; level: 'REQUIRED' | 'PREFERRED' }[]
  minExperienceYears: number | null
  hiringManagerId: number | null
  recruiterId: number
  deadline: string | null
  priority: Priority
  requiresApproval: boolean
  status: JobStatus
  readyToPublish: boolean
  rejectionReason: string | null
  utmSource: string | null
  utmMedium: string | null
  publishedAt: string | null
  closedAt: string | null
  applicationCount: number
  createdAt: string
  updatedAt: string
  /** Send it back unchanged when saving an edit. */
  version: number
}

export interface JobPayload {
  title: string
  departmentId: number | null
  employmentType: EmploymentType
  location: string | null
  positionsCount: number
  salaryMin: number | null
  salaryMax: number | null
  salaryCurrency: Currency
  description: string | null
  skillIds: number[]
  preferredSkillIds: number[]
  minExperienceYears: number | null
  hiringManagerId: number | null
  deadline: string | null
  priority: Priority
  requiresApproval: boolean
  utmSource: string | null
  utmMedium: string | null
  recruiterId?: number
  version?: number
}

export interface JobStats {
  total: number
  published: number
  draft: number
  pendingApproval: number
  closed: number
}

export interface BulkResult {
  succeeded: number
  failed: number
  results: { jobId: number; success: boolean; message: string | null }[]
}
