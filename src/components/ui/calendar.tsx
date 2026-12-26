import { DayPicker } from 'react-day-picker'
import { vi } from 'react-day-picker/locale'
import 'react-day-picker/style.css'
import { isoDate } from '@/lib/date-input'

interface CalendarProps {
  /** YYYY-MM-DD, or empty */
  value: string
  onChange: (value: string) => void
  min?: string
  max?: string
}

/** The picker works with the days of the browser; only year, month and day are used, never the instant. */
const toDay = (value: string | undefined) => {
  if (!value) return undefined
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export default function Calendar({ value, onChange, min, max }: CalendarProps) {
  const [first, last] = [toDay(min), toDay(max)]
  return (
    <DayPicker
      mode="single"
      required
      autoFocus
      locale={vi}
      selected={toDay(value)}
      defaultMonth={toDay(value) ?? first ?? last}
      startMonth={first}
      endMonth={last}
      disabled={[...(first ? [{ before: first }] : []), ...(last ? [{ after: last }] : [])]}
      onSelect={(day: Date) => onChange(isoDate(day.getFullYear(), day.getMonth() + 1, day.getDate())!)}
    />
  )
}
