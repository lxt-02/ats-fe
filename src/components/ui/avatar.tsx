import { cn } from '@/lib/utils'

const COLORS = ['bg-indigo-600', 'bg-pink-600', 'bg-blue-600', 'bg-violet-600', 'bg-emerald-700', 'bg-orange-700']

/** Initials on a colour that stays the same for the same person. */
export function Avatar({ name, seed, className }: { name: string | null; seed: number; className?: string }) {
  const words = (name ?? '?').trim().split(/\s+/)
  const initials = `${words[0]?.[0] ?? '?'}${words.length > 1 ? words.at(-1)![0] : ''}`.toUpperCase()
  return (
    <span aria-hidden className={cn('grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold text-white', COLORS[seed % COLORS.length], className)}>
      {initials}
    </span>
  )
}
