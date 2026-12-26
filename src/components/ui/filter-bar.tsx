import { ChevronDown, FilterX, SlidersHorizontal } from 'lucide-react'
import { Children, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Button } from './button'
import { DateInput } from './date-input'
import { Field } from './field'
import { Select, type Option } from './select'

interface FilterBarProps {
  /** Shown while a filter is set. */
  onClear?: (() => void) | false
  className?: string
  children: ReactNode
}

/** Filters above a list: each has its name above it, and they line up in columns on every screen. */
export function FilterBar({ onClear, className, children }: FilterBarProps) {
  // On a phone many filters would push the list off the screen.
  const [open, setOpen] = useState(false)
  const folds = Children.count(children) > 2
  return (
    <section aria-label="Bộ lọc" className={cn('grid grid-cols-1 items-start gap-3 rounded-xl border bg-card p-4 shadow-xs sm:grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] print:hidden', className)}>
      {folds && (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex items-center gap-2 text-sm font-medium sm:hidden">
          <SlidersHorizontal className="size-4" /> Bộ lọc
          {onClear && <span className="rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">Đang lọc</span>}
          <ChevronDown className={cn('ml-auto size-4 transition-transform', open && 'rotate-180')} />
        </button>
      )}
      <div className={cn('contents', folds && !open && 'max-sm:hidden')}>{children}</div>
      {onClear && (
        <Button variant="ghost" className="self-end justify-self-start text-muted-foreground" onClick={onClear}>
          <FilterX /> Bỏ lọc
        </Button>
      )}
    </section>
  )
}

const ALL = 'all'

interface SelectFilterProps {
  label: string
  /** Name of the choice that filters nothing. */
  all: string
  value: string
  onChange: (value: string) => void
  options: Option[]
}

export function SelectFilter({ label, all, value, onChange, options }: SelectFilterProps) {
  return (
    <Field label={label}>
      {(control) => <Select {...control} value={value || ALL} onValueChange={(next) => onChange(next === ALL ? '' : next)} options={[{ value: ALL, label: all }, ...options]} />}
    </Field>
  )
}

interface DateFilterProps {
  from: string
  to: string
  onChange: (name: 'from' | 'to', value: string) => void
  labels?: [string, string]
}

export function DateFilters({ from, to, onChange, labels = ['Từ ngày', 'Đến ngày'] }: DateFilterProps) {
  return (
    <>
      <Field label={labels[0]}>{(control) => <DateInput {...control} value={from} max={to || undefined} onChange={(value) => onChange('from', value)} />}</Field>
      <Field label={labels[1]}>{(control) => <DateInput {...control} value={to} min={from || undefined} onChange={(value) => onChange('to', value)} />}</Field>
    </>
  )
}
