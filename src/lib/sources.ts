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

/** The reports write the same source as "Company Website". */
export const sourceCode = (source: string) => source.trim().toUpperCase().replace(/\s+/g, '_')

export function sourceLabel(source: string | null): string {
  if (!source) return '—'
  return SOURCES.find((item) => item.value === sourceCode(source))?.label ?? humanize(source)
}
