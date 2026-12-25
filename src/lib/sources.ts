import { humanize } from './format'

/** Answers to "How did you hear about us?" */
export const SOURCES = [
  { value: 'LINKEDIN', label: 'LinkedIn' },
  { value: 'COMPANY_WEBSITE', label: 'Company website' },
  { value: 'VIETNAMWORKS', label: 'VietnamWorks' },
  { value: 'TOPCV', label: 'TopCV' },
  { value: 'EMPLOYEE_REFERRAL', label: 'Employee referral' },
  { value: 'JOB_FAIR', label: 'Job fair' },
  { value: 'OTHER', label: 'Other' },
]

export function sourceLabel(source: string | null): string {
  if (!source) return '—'
  return SOURCES.find((item) => item.value === source)?.label ?? humanize(source)
}
