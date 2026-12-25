import { Building2, CalendarDays, Clock, MapPin, Wallet, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { SkillChips } from '@/components/skill-chips'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/state'
import { formatDate, formatSalary, humanize } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { CareerJob } from './api'

export function JobUnavailable({ error }: { error: unknown }) {
  return (
    <ErrorState title="This position is not available" error={error}>
      <Button asChild variant="outline">
        <Link to="/careers">See open positions</Link>
      </Button>
    </ErrorState>
  )
}

export function JobSummary({ job, children }: { job: CareerJob; children?: ReactNode }) {
  const salary = formatSalary(job)
  return (
    <aside className="grid gap-4 rounded-xl border border-t-4 border-t-primary bg-card p-6 text-sm shadow-xs lg:sticky lg:top-24">
      <h2 className="text-lg font-semibold">{job.title}</h2>
      {job.department?.name && <Line icon={Building2}>{job.department.name}</Line>}
      {job.location && <Line icon={MapPin}>{job.location}</Line>}
      {job.employmentType && <Line icon={Clock}>{humanize(job.employmentType)}</Line>}
      {salary && <Line icon={Wallet}>{salary}</Line>}
      {job.deadline && (
        <Line icon={CalendarDays} className={cn(job.deadlineApproaching && 'font-medium text-destructive')}>
          Deadline: {formatDate(job.deadline)}
        </Line>
      )}
      {job.skills.length > 0 && <SkillChips skills={job.skills} />}
      {children}
    </aside>
  )
}

function Line({ icon: Icon, className, children }: { icon: LucideIcon; className?: string; children: ReactNode }) {
  return (
    <p className={cn('flex gap-2', className)}>
      <Icon className="size-4 shrink-0 translate-y-0.5 text-muted-foreground" /> <span>{children}</span>
    </p>
  )
}
