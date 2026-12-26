import { CalendarDays } from 'lucide-react'
import { Popover } from 'radix-ui'
import { lazy, Suspense, useState } from 'react'
import { parseDate, parseTime } from '@/lib/date-input'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { FieldControlProps } from './field'
import { Input } from './input'
import { Skeleton } from './skeleton'

const Calendar = lazy(() => import('./calendar'))

interface ControlProps extends Partial<FieldControlProps> {
  'aria-label'?: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  className?: string
}

interface DateInputProps extends ControlProps {
  /** Days outside min and max, both YYYY-MM-DD, cannot be chosen. */
  min?: string
  max?: string
  onBlur?: () => void
}

/** A day as DD/MM/YYYY in every browser: typed, or chosen from a calendar. The value is YYYY-MM-DD, or empty. */
export function DateInput({ value, onChange, min, max, className, onBlur, ...control }: DateInputProps) {
  const [open, setOpen] = useState(false)
  // Only while typing: otherwise the field shows the value.
  const [draft, setDraft] = useState<string | null>(null)
  const problem = draft !== null && draft.trim() !== '' && (!parseDate(draft) || !!outside(parseDate(draft)!, min, max))

  const type = (text: string) => {
    setDraft(text)
    const date = text.trim() === '' ? '' : parseDate(text)
    if (date !== null && !outside(date, min, max)) onChange(date)
  }
  return (
    <div className={cn('relative', className)}>
      <Input
        {...control}
        inputMode="numeric"
        autoComplete="off"
        placeholder="nn/tt/nnnn"
        className="pr-10 tabular-nums"
        value={draft ?? (value ? formatDate(value) : '')}
        aria-invalid={control['aria-invalid'] || problem}
        onChange={(event) => type(event.target.value)}
        onBlur={() => {
          setDraft(null)
          onBlur?.()
        }}
      />
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          type="button"
          aria-label="Mở lịch"
          className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/30"
        >
          <CalendarDays className="size-4" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="end"
            sideOffset={4}
            className="z-50 rounded-md border bg-popover p-3 shadow-md data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
          >
            <Suspense fallback={<Skeleton className="h-72 w-64" />}>
              <Calendar
                value={value}
                min={min}
                max={max}
                onChange={(date) => {
                  setDraft(null)
                  onChange(date)
                  setOpen(false)
                }}
              />
            </Suspense>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}

const outside = (date: string, min?: string, max?: string) => date !== '' && ((min && date < min) || (max && date > max))

/** A 24-hour time as HH:mm in every browser. "9" and "9h30" are understood too. */
export function TimeInput({ value, onChange, className, ...control }: ControlProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const problem = draft !== null && draft.trim() !== '' && !parseTime(draft)
  return (
    <Input
      {...control}
      inputMode="numeric"
      autoComplete="off"
      placeholder="gg:pp"
      className={cn('tabular-nums', className)}
      value={draft ?? value}
      aria-invalid={control['aria-invalid'] || problem}
      onChange={(event) => {
        setDraft(event.target.value)
        onChange(parseTime(event.target.value) ?? '')
      }}
      onBlur={() => setDraft(null)}
    />
  )
}
