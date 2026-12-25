import type { ParseStatus } from '@/features/pipeline/types'
import { cn } from '@/lib/utils'

const STATUS: Record<ParseStatus, [label: string, tone: string]> = {
  PENDING: ['Reading CV…', 'bg-blue-50 text-blue-800'],
  PARSED: ['CV read', 'bg-emerald-50 text-emerald-800'],
  PARTIAL: ['Check details', 'bg-amber-50 text-amber-800'],
  FAILED: ['Unreadable CV', 'bg-red-50 text-red-800'],
}

export function ParseBadge({ status }: { status: ParseStatus }) {
  const [label, tone] = STATUS[status]
  return <span className={cn('rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap', tone)}>{label}</span>
}
