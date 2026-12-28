import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const TONES = {
  neutral: 'bg-muted text-foreground',
  good: 'bg-emerald-50 text-emerald-800',
  warning: 'bg-amber-50 text-amber-900',
  bad: 'bg-red-50 text-red-800',
  info: 'bg-blue-50 text-blue-800',
}
export type Tone = keyof typeof TONES

export const Badge = ({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) => (
  <span className={cn('inline-block rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap', TONES[tone])}>{children}</span>
)
