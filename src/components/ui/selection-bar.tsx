import type { ReactNode } from 'react'
import { Button } from './button'

interface SelectionBarProps {
  count: number
  noun: string
  /** What selecting is good for, shown while nothing is selected. */
  hint: string
  onClear: () => void
  /** Buttons that work on the selected rows */
  children: ReactNode
}

/** Actions on ticked rows appear once a row is ticked, instead of being there but switched off. */
export function SelectionBar({ count, noun, hint, onClear, children }: SelectionBarProps) {
  if (count === 0) return <p className="text-sm text-muted-foreground">{hint}</p>
  return (
    <div role="region" aria-label="Các dòng đã chọn" className="sticky top-2 z-20 flex flex-wrap items-center gap-3 rounded-lg border border-indigo-200 bg-secondary px-4 py-2 shadow-sm">
      <p className="text-sm font-medium">
        Đã chọn {count} {noun}
      </p>
      <Button size="sm" variant="ghost" onClick={onClear}>
        Bỏ chọn
      </Button>
      <div className="ml-auto flex flex-wrap gap-2">{children}</div>
    </div>
  )
}
