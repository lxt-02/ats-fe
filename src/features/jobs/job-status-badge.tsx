import { cn } from '@/lib/utils'
import type { JobStatus } from './types'

const STYLES: Record<JobStatus, { label: string; className: string }> = {
  PUBLISHED: { label: 'Đang đăng', className: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  DRAFT: { label: 'Bản nháp', className: 'bg-amber-50 text-amber-800 ring-amber-200' },
  PENDING_APPROVAL: { label: 'Chờ duyệt', className: 'bg-blue-50 text-blue-800 ring-blue-200' },
  CLOSED: { label: 'Đã đóng', className: 'bg-slate-100 text-slate-700 ring-slate-200' },
}

export function JobStatusBadge({ status }: { status: JobStatus }) {
  const { label, className } = STYLES[status]
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ring-1 ring-inset', className)}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  )
}
