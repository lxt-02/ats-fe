const BUSINESS_TIME_ZONE = 'Asia/Ho_Chi_Minh'

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: BUSINESS_TIME_ZONE,
})

/** DD/MM/YYYY (NFR-QA-09) for an instant or a plain "YYYY-MM-DD" date. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (plain) return `${plain[3]}/${plain[2]}/${plain[1]}`
  return dateFormat.format(new Date(value))
}

/** Today in Vietnam as YYYY-MM-DD: deadlines are checked against this date by the backend. */
export function businessToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: BUSINESS_TIME_ZONE }).format(now)
}

export function formatMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat(currency === 'VND' ? 'vi-VN' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(amount)
}

/** "FULL_TIME" -> "Full time" */
export function humanize(value: string): string {
  const text = value.toLowerCase().replaceAll('_', ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

const dateTimeFormat = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: BUSINESS_TIME_ZONE,
})

/** DD/MM/YYYY, HH:mm in Vietnam */
export function formatDateTime(value: string): string {
  return dateTimeFormat.format(new Date(value))
}

const timeFormat = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: BUSINESS_TIME_ZONE })

/** HH:mm in Vietnam */
export const formatTime = (value: string) => timeFormat.format(new Date(value))

/** The day in Vietnam as YYYY-MM-DD */
export const toBusinessDate = (instant: string) => businessToday(new Date(instant))

/** Value of a datetime-local control, read and written as Vietnam time (UTC+7, no daylight saving). */
export const toLocalInput = (instant: string) =>
  new Date(Date.parse(instant) + 7 * 60 * 60 * 1000).toISOString().slice(0, 16)
export const fromLocalInput = (value: string) => `${value}:00+07:00`

const relativeFormat = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

/** "2 days ago" */
export function formatRelative(value: string, now = Date.now()): string {
  const days = Math.max(0, Math.floor((now - Date.parse(value)) / 86_400_000))
  if (days < 7) return relativeFormat.format(-days, 'day')
  if (days < 30) return relativeFormat.format(-Math.floor(days / 7), 'week')
  if (days < 365) return relativeFormat.format(-Math.floor(days / 30), 'month')
  return relativeFormat.format(-Math.floor(days / 365), 'year')
}

export function formatSize(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

interface Salary {
  salaryMin: number | null
  salaryMax: number | null
  salaryCurrency: string | null
}

/** Null when no salary is given. */
export function formatSalary({ salaryMin, salaryMax, salaryCurrency }: Salary): string | null {
  const currency = salaryCurrency ?? 'VND'
  if (salaryMin !== null && salaryMax !== null) return `${formatMoney(salaryMin, currency)} – ${formatMoney(salaryMax, currency)}`
  if (salaryMin !== null) return `From ${formatMoney(salaryMin, currency)}`
  if (salaryMax !== null) return `Up to ${formatMoney(salaryMax, currency)}`
  return null
}
