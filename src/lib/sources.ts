import { humanize } from './labels'

/** Answers to "How did you hear about us?" */
export const SOURCES = [
  { value: 'LINKEDIN', label: 'LinkedIn' },
  { value: 'COMPANY_WEBSITE', label: 'Trang tuyển dụng công ty' },
  { value: 'VIETNAMWORKS', label: 'VietnamWorks' },
  { value: 'TOPCV', label: 'TopCV' },
  { value: 'EMPLOYEE_REFERRAL', label: 'Nhân viên giới thiệu' },
  { value: 'JOB_FAIR', label: 'Ngày hội việc làm' },
  { value: 'OTHER', label: 'Nguồn khác' },
]

/** The reports write the same source as "Company Website". */
export const sourceCode = (source: string) => source.trim().toUpperCase().replace(/\s+/g, '_')

export function sourceLabel(source: string | null): string {
  if (!source) return '—'
  return SOURCES.find((item) => item.value === sourceCode(source))?.label ?? humanize(source)
}
