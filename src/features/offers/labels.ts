import { formatSalary } from '@/lib/format'
import type { ApproverRole, Offer, SalaryRange } from './api'

export const APPROVER: Record<ApproverRole, string> = { HIRING_MANAGER: 'Trưởng bộ phận', HR_DIRECTOR: 'Giám đốc nhân sự' }

export const salaryRange = (range: SalaryRange | null) =>
  (range && formatSalary({ salaryMin: range.min, salaryMax: range.max, salaryCurrency: range.currency })) ?? 'Chưa ghi'

/** The email link decides for the HR director, who has no account. */
export const waitsForManager = (offer: Offer) => offer.status === 'PENDING_APPROVAL' && offer.approvals.find((step) => !step.decidedAt)?.role === 'HIRING_MANAGER'
