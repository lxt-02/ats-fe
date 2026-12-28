import { ArrowLeft, Download, Eye, User } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/state'
import { useUser } from '@/features/directory/api'
import { formatDate, formatDateTime } from '@/lib/format'
import { viewCv } from '@/lib/cv-file'
import { saveFile } from '@/lib/save-file'
import { useSessionUser } from '@/lib/session'
import { sourceLabel } from '@/lib/sources'
import { cn } from '@/lib/utils'
import { EmailsPanel } from '@/features/emails/emails-panel'
import { OffersPanel } from '@/features/offers/offers-panel'
import { useApplication, useInterviews } from './api'
import { InterviewsPanel } from './interviews-panel'
import type { StageAction } from './moves'
import { NotesPanel } from './notes-panel'
import { StageActionDialog } from './stage-action-dialog'
import { StageBadge } from './stage-badge'
import { STAGES, type ApplicationDetail, type Interview } from './types'

/** SCR-INTERNAL-004, with evaluation notes (SCR-NOTE-001) and interviews */
export function ApplicationPage() {
  const id = Number(useParams().id)
  const { data: application, error, refetch } = useApplication(id)
  if (application) return <ApplicationView key={application.id} application={application} />
  if (error) return <ErrorState title="This application could not be opened" error={error} onRetry={refetch} />
  return <Skeleton className="h-120" />
}

function ApplicationView({ application }: { application: ApplicationDetail }) {
  const canManage = useSessionUser()?.role !== 'HIRING_MANAGER'
  const interviews = useInterviews(application.id)
  const [action, setAction] = useState<StageAction | null>(null)
  const name = application.candidateName ?? 'Unnamed candidate'
  const { hiringDecision } = application

  return (
    <div className="grid grid-cols-1 gap-6">
      <Link to={`/pipeline?jobId=${application.jobId}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to pipeline
      </Link>
      <header className="flex flex-wrap items-center gap-5 rounded-xl border bg-card p-6 shadow-xs">
        <Avatar name={application.candidateName} seed={application.candidateId} className="size-16 text-xl" />
        <div className="grid min-w-0 flex-1 basis-44 gap-1 break-words">
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-semibold tracking-tight">
            {name} <StageBadge stage={application.status} label={application.stageName} />
          </h1>
          <p className="text-sm text-muted-foreground">{[application.candidateEmail, application.candidatePhone].filter(Boolean).join(' · ')}</p>
          <p className="text-xs text-muted-foreground">
            {application.code} · Applied {formatDate(application.appliedAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to={`/candidates/${application.candidateId}`}>
              <User /> Profile
            </Link>
          </Button>
          {application.cvId !== null && (
            <>
              <Button variant="outline" onClick={() => viewCv(application.candidateId, application.cvId!)}>
                <Eye /> View CV
              </Button>
              <Button variant="outline" onClick={() => saveFile(`/candidates/${application.candidateId}/cvs/${application.cvId}/file`, 'cv')}>
                <Download /> Download CV
              </Button>
            </>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid grid-cols-1 gap-6">
          <Panel title="Application details">
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <Fact label="Applied position">
                <Link to={`/jobs/${application.jobId}`} className="text-primary hover:underline">
                  {application.jobTitle}
                </Link>
              </Fact>
              <Fact label="Source">{sourceLabel(application.source)}</Fact>
              {application.referralCode && <Fact label="Referral code">{application.referralCode}</Fact>}
              {application.transferredFromId !== null && (
                <Fact label="Transferred from">
                  <Link to={`/applications/${application.transferredFromId}`} className="text-primary hover:underline">
                    Earlier application
                  </Link>
                </Fact>
              )}
              {hiringDecision && (
                <Fact label="Hiring manager decision">
                  {hiringDecision.approved ? `Approved for ${hiringDecision.team?.name ?? 'a team'}` : 'Rejected'}
                  {hiringDecision.comment && <span className="block font-normal text-muted-foreground">{hiringDecision.comment}</span>}
                </Fact>
              )}
            </dl>
            {application.coverLetter && (
              <div className="grid gap-1 border-t pt-4 text-sm">
                <h3 className="text-xs text-muted-foreground">Cover letter</h3>
                <p className="whitespace-pre-line">{application.coverLetter}</p>
              </div>
            )}
          </Panel>
          <InterviewsPanel interviews={interviews.data} error={interviews.error} canManage={canManage} />
          <OffersPanel application={application} />
          <NotesPanel application={application} />
          <EmailsPanel application={application} canShare={canManage} />
        </div>
        <Panel title="Pipeline timeline">
          <Timeline transitions={application.transitions} />
          <NextSteps application={application} interviews={interviews.data} canManage={canManage} onAction={setAction} />
        </Panel>
      </div>
      {action && (
        <StageActionDialog
          action={action}
          subject={{ applicationId: application.id, jobId: application.jobId, candidateName: name }}
          onClose={() => setAction(null)}
        />
      )}
    </div>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  )
}

function Timeline({ transitions }: { transitions: ApplicationDetail['transitions'] }) {
  return (
    <ol className="grid">
      {transitions.map((step, index) => {
        const last = index === transitions.length - 1
        return (
          <li key={index} className={cn('relative grid gap-0.5 border-l-2 pb-5 pl-6 text-sm', last ? 'border-transparent' : 'border-emerald-600')}>
            <span aria-hidden className={cn('absolute top-0.5 -left-[7px] size-3 rounded-full', last ? 'bg-primary ring-4 ring-secondary' : 'bg-emerald-600')} />
            <span className={cn('font-medium', last && 'text-primary')}>{STAGES[step.toStatus]}</span>
            <span className="text-xs text-muted-foreground">
              {formatDateTime(step.movedAt)}
              {/* Automatic moves are recorded as "system", which is no portal user. */}
              {Number(step.movedBy) > 0 && <MovedBy id={Number(step.movedBy)} />}
            </span>
            {step.note && <span className="text-xs">{step.note}</span>}
          </li>
        )
      })}
    </ol>
  )
}

function MovedBy({ id }: { id: number }) {
  const { data: user } = useUser(id)
  return user ? ` · ${user.fullName}` : null
}

interface NextStepsProps {
  application: ApplicationDetail
  interviews: Interview[] | undefined
  canManage: boolean
  onAction: (action: StageAction) => void
}

function NextSteps({ application, interviews, canManage, onAction }: NextStepsProps) {
  const { status, allowedMoves } = application
  const scheduled = (round: Interview['round']) => interviews?.some((item) => item.round === round && item.status === 'SCHEDULED')
  const steps: { label: string; action: StageAction; look?: 'success' | 'outline' | 'danger' }[] = []

  if (canManage) {
    // An interview that was cancelled leaves the candidate in the stage without one.
    if (status === 'CV_PASSED' || (status === 'TECHNICAL_INTERVIEW' && scheduled('TECHNICAL') === false)) {
      steps.push({ label: 'Schedule technical interview', action: { type: 'schedule', round: 'TECHNICAL' } })
    }
    if (status === 'TECHNICAL_INTERVIEW' && scheduled('TECHNICAL')) steps.push({ label: 'Import interview result', action: { type: 'import-result' } })
    if (status === 'TECH_PASSED' || (status === 'HM_INTERVIEW' && scheduled('HIRING_MANAGER') === false)) {
      steps.push({ label: 'Schedule HM interview', action: { type: 'schedule', round: 'HIRING_MANAGER' } })
    }
  }
  for (const to of allowedMoves) {
    if (to !== 'REJECTED') steps.push({ label: `Move to ${STAGES[to]}`, action: { type: 'move', to }, look: to === 'HIRED' || to === 'OFFER_DECLINED' ? 'outline' : undefined })
  }
  if (application.canDecide) steps.push({ label: 'Approve & assign', action: { type: 'approve' }, look: 'success' })
  if (application.canTransfer) steps.push({ label: 'Transfer to another job', action: { type: 'transfer' }, look: 'outline' })
  if (application.canReopen) steps.push({ label: 'Reopen', action: { type: 'reopen' }, look: 'outline' })
  if (allowedMoves.includes('REJECTED')) steps.push({ label: 'Reject', action: { type: 'move', to: 'REJECTED' }, look: 'danger' })
  if (application.canDecide) steps.push({ label: 'Reject', action: { type: 'decline' }, look: 'danger' })

  if (steps.length === 0) return null
  return (
    <div className="grid gap-2 border-t pt-4">
      <h3 className="text-xs text-muted-foreground">Next steps</h3>
      {steps.map(({ label, action, look }) => (
        <Button key={label} variant={look === 'danger' ? 'outline' : look} className={cn(look === 'danger' && 'text-destructive')} onClick={() => onAction(action)}>
          {label}
        </Button>
      ))}
    </div>
  )
}
