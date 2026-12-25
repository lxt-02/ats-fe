import { cn } from '@/lib/utils'
import { STAGES, type Stage } from './types'

const TONES: Record<Stage, string> = {
  NEW: 'bg-indigo-50 text-indigo-800 ring-indigo-200',
  CV_SCREENING: 'bg-sky-50 text-sky-800 ring-sky-200',
  CV_PASSED: 'bg-teal-50 text-teal-800 ring-teal-200',
  TECHNICAL_INTERVIEW: 'bg-violet-50 text-violet-800 ring-violet-200',
  TECH_PASSED: 'bg-green-50 text-green-800 ring-green-200',
  HM_INTERVIEW: 'bg-amber-50 text-amber-800 ring-amber-200',
  OFFERED: 'bg-blue-50 text-blue-800 ring-blue-200',
  HIRED: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  OFFER_DECLINED: 'bg-slate-100 text-slate-700 ring-slate-200',
  TRANSFERRED: 'bg-slate-100 text-slate-700 ring-slate-200',
  REJECTED: 'bg-red-50 text-red-800 ring-red-200',
}

export function StageBadge({ stage, label }: { stage: Stage; label?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ring-1 ring-inset', TONES[stage])}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label ?? STAGES[stage]}
    </span>
  )
}
