import { FileText, MailCheck } from 'lucide-react'
import { Link, Navigate } from 'react-router'
import { toast } from 'sonner'
import { Badge, type Tone } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/state'
import { ApiError } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { useSessionUser } from '@/lib/session'
import { toastError } from '@/lib/use-write'
import { useMyApplications, useResendVerification, type CandidateStatus } from './api'

const STATUS: Record<CandidateStatus, { label: string; tone: Tone }> = {
  UNDER_REVIEW: { label: 'Under review', tone: 'info' },
  INTERVIEWING: { label: 'Interviewing', tone: 'info' },
  OFFERED: { label: 'Offer', tone: 'good' },
  HIRED: { label: 'Hired', tone: 'good' },
  OFFER_DECLINED: { label: 'Offer declined', tone: 'neutral' },
  TRANSFERRED: { label: 'Moved to another job', tone: 'neutral' },
  NOT_SELECTED: { label: 'Not selected', tone: 'neutral' },
}

/** UC-01.11 */
export function MyApplicationsPage() {
  const user = useSessionUser()
  const isCandidate = user?.role === 'CANDIDATE'
  const { data: applications, error, refetch } = useMyApplications(isCandidate)
  const resend = useResendVerification()

  if (!user) return <Navigate to="/sign-in" replace state={{ from: '/my-applications' }} />
  if (!isCandidate) return <Navigate to="/" replace />
  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-6 px-4 py-10 sm:px-6">
      <header className="grid gap-1">
        <h1 className="text-[28px] font-bold tracking-tight">My applications</h1>
        <p className="text-sm text-muted-foreground">Applications sent with {user.email}</p>
      </header>
      {applications ? (
        applications.length > 0 ? (
          <ul className="grid gap-3">
            {applications.map((item) => (
              <li key={item.applicationId} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-card p-5 shadow-xs">
                <div className="grid min-w-0 flex-1 basis-60 gap-0.5">
                  <Link to={`/careers/${item.jobId}`} className="font-medium hover:text-primary hover:underline">
                    {item.jobTitle}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {item.applicationCode} · Applied {formatDate(item.appliedAt)}
                  </p>
                </div>
                <Badge tone={STATUS[item.status].tone}>{STATUS[item.status].label}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={FileText} title="No applications yet">
            <Button asChild variant="outline-primary">
              <Link to="/careers">See open positions</Link>
            </Button>
          </EmptyState>
        )
      ) : error ? (
        error instanceof ApiError && error.rule === 'APPLICATION_R9' ? (
          <EmptyState icon={MailCheck} title="Please confirm your email address">
            <p className="mb-4">We sent a link to {user.email}. Open it to see your applications.</p>
            <Button
              variant="outline"
              loading={resend.isPending}
              onClick={() => resend.mutate(undefined, { onSuccess: () => toast.success(`We sent a new link to ${user.email}.`), onError: toastError })}
            >
              Send the link again
            </Button>
          </EmptyState>
        ) : (
          <ErrorState title="Your applications could not be loaded" error={error} onRetry={refetch} />
        )
      ) : (
        <Skeleton className="h-40" />
      )}
      <p className="text-sm text-muted-foreground">
        To get a copy of your data or have it removed, open{' '}
        <Link to="/personal-data" className="text-primary hover:underline">
          My personal data
        </Link>
        .
      </p>
    </div>
  )
}
