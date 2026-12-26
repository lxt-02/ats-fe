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
import { STAGES, type ApplicationDetail, type Interview, type Stage } from './types'

/** SCR-INTERNAL-004, with evaluation notes (SCR-NOTE-001) and interviews */
export function ApplicationPage() {
  const id = Number(useParams().id)
  const { data: application, error, refetch } = useApplication(id)
  if (application) return <ApplicationView key={application.id} application={application} />
  if (error) return <ErrorState title="Không mở được đơn này" error={error} onRetry={refetch} />
  return <Skeleton className="h-120" />
}

function ApplicationView({ application }: { application: ApplicationDetail }) {
  const canManage = useSessionUser()?.role !== 'HIRING_MANAGER'
  const interviews = useInterviews(application.id)
  const [action, setAction] = useState<StageAction | null>(null)
  const name = application.candidateName ?? 'Ứng viên chưa có tên'
  const { hiringDecision } = application

  return (
    <div className="grid grid-cols-1 gap-6">
      <Link to={`/pipeline?jobId=${application.jobId}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Về quy trình
      </Link>
      <header className="flex flex-wrap items-center gap-5 rounded-xl border bg-card p-6 shadow-xs">
        <Avatar name={application.candidateName} seed={application.candidateId} className="size-16 text-xl" />
        <div className="grid min-w-0 flex-1 basis-44 gap-1 break-words">
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-semibold tracking-tight">
            {name} <StageBadge stage={application.status} label={application.stageName} />
          </h1>
          <p className="text-sm text-muted-foreground">{[application.candidateEmail, application.candidatePhone].filter(Boolean).join(' · ')}</p>
          <p className="text-xs text-muted-foreground">
            {application.code} · Nộp ngày {formatDate(application.appliedAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to={`/candidates/${application.candidateId}`}>
              <User /> Hồ sơ ứng viên
            </Link>
          </Button>
          {application.cvId !== null && (
            <>
              <Button variant="outline" onClick={() => viewCv(application.candidateId, application.cvId!)}>
                <Eye /> Xem CV
              </Button>
              <Button variant="outline" onClick={() => saveFile(`/candidates/${application.candidateId}/cvs/${application.cvId}/file`, 'cv')}>
                <Download /> Tải CV
              </Button>
            </>
          )}
        </div>
      </header>
      <NextSteps application={application} interviews={interviews.data} canManage={canManage} onAction={setAction} />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid grid-cols-1 gap-6">
          <Panel title="Thông tin đơn">
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <Fact label="Vị trí ứng tuyển">
                <Link to={`/jobs/${application.jobId}`} className="text-primary hover:underline">
                  {application.jobTitle}
                </Link>
              </Fact>
              <Fact label="Nguồn">{sourceLabel(application.source)}</Fact>
              {application.referralCode && <Fact label="Mã giới thiệu">{application.referralCode}</Fact>}
              {application.transferredFromId !== null && (
                <Fact label="Chuyển từ">
                  <Link to={`/applications/${application.transferredFromId}`} className="text-primary hover:underline">
                    Đơn trước đó
                  </Link>
                </Fact>
              )}
              {hiringDecision && (
                <Fact label="Quyết định của trưởng bộ phận">
                  {hiringDecision.approved ? `Đã duyệt vào ${hiringDecision.team?.name ?? 'một phòng ban'}` : 'Đã từ chối'}
                  {hiringDecision.comment && <span className="block font-normal text-muted-foreground">{hiringDecision.comment}</span>}
                </Fact>
              )}
            </dl>
            {application.coverLetter && (
              <div className="grid gap-1 border-t pt-4 text-sm">
                <h3 className="text-xs text-muted-foreground">Thư giới thiệu</h3>
                <p className="whitespace-pre-line">{application.coverLetter}</p>
              </div>
            )}
          </Panel>
          <InterviewsPanel interviews={interviews.data} error={interviews.error} canManage={canManage} />
          <OffersPanel application={application} />
          <NotesPanel application={application} />
          <EmailsPanel application={application} canShare={canManage} />
        </div>
        <Panel title="Lịch sử chuyển bước">
          <Timeline transitions={application.transitions} />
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
      steps.push({ label: 'Đặt lịch phỏng vấn kỹ thuật', action: { type: 'schedule', round: 'TECHNICAL' } })
    }
    if (status === 'TECHNICAL_INTERVIEW' && scheduled('TECHNICAL')) steps.push({ label: 'Nhập kết quả phỏng vấn', action: { type: 'import-result' } })
    if (status === 'TECH_PASSED' || (status === 'HM_INTERVIEW' && scheduled('HIRING_MANAGER') === false)) {
      steps.push({ label: 'Đặt lịch phỏng vấn trưởng bộ phận', action: { type: 'schedule', round: 'HIRING_MANAGER' } })
    }
  }
  for (const to of allowedMoves) {
    if (to !== 'REJECTED') steps.push({ label: `Chuyển sang ${STAGES[to]}`, action: { type: 'move', to }, look: to === 'HIRED' || to === 'OFFER_DECLINED' ? 'outline' : undefined })
  }
  if (application.canDecide) steps.push({ label: 'Duyệt và phân phòng ban', action: { type: 'approve' }, look: 'success' })
  if (application.canTransfer) steps.push({ label: 'Chuyển sang tin khác', action: { type: 'transfer' }, look: 'outline' })
  if (application.canReopen) steps.push({ label: 'Mở lại đơn', action: { type: 'reopen' }, look: 'outline' })
  if (allowedMoves.includes('REJECTED')) steps.push({ label: 'Loại', action: { type: 'move', to: 'REJECTED' }, look: 'danger' })
  if (application.canDecide) steps.push({ label: 'Loại', action: { type: 'decline' }, look: 'danger' })

  const primary = steps.findIndex((step) => !step.look || step.look === 'success')
  return (
    <section aria-labelledby="next-step" className="grid gap-5 rounded-xl border bg-card p-6 shadow-xs">
      <Progress status={status} transitions={application.transitions} />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg bg-secondary/60 px-4 py-3">
        <div className="min-w-0 flex-1 basis-72">
          <h2 id="next-step" className="text-sm font-semibold">
            Bước tiếp theo
          </h2>
          <p className="text-sm text-muted-foreground">{advice(application, canManage, !!scheduled('TECHNICAL'), !!scheduled('HIRING_MANAGER'))}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {steps.map(({ label, action, look }, index) => (
            <Button
              key={label}
              variant={index === primary ? (look as 'success' | undefined) : 'outline'}
              className={cn(look === 'danger' && 'text-destructive')}
              onClick={() => onAction(action)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
    </section>
  )
}

/** One sentence on what is expected now, for the person who is looking. */
function advice({ status, canDecide }: ApplicationDetail, canManage: boolean, technicalSet: boolean, managerSet: boolean): string {
  switch (status) {
    case 'NEW':
      return canManage ? 'Đơn mới. Bấm chuyển sang Sàng lọc CV khi bạn bắt đầu xem.' : 'Nhân viên tuyển dụng sẽ xem đơn này trước.'
    case 'CV_SCREENING':
      return canManage ? 'Đọc CV, rồi cho ứng viên đi tiếp hoặc loại.' : 'Nhân viên tuyển dụng đang xem CV.'
    case 'CV_PASSED':
      return canManage ? 'CV đạt. Hãy đặt lịch phỏng vấn kỹ thuật.' : 'Đang chờ đặt lịch phỏng vấn kỹ thuật.'
    case 'TECHNICAL_INTERVIEW':
      if (!canManage) return 'Đang phỏng vấn kỹ thuật.'
      return technicalSet ? 'Sau buổi phỏng vấn, nhập phiếu kết quả để ứng viên đi tiếp.' : 'Buổi phỏng vấn đã hủy hoặc chưa có. Hãy đặt lịch lại.'
    case 'TECH_PASSED':
      return canManage ? 'Đạt kỹ thuật. Hãy đặt lịch phỏng vấn với trưởng bộ phận.' : 'Đang chờ đặt lịch phỏng vấn với bạn.'
    case 'HM_INTERVIEW':
      if (canDecide) return 'Sau buổi phỏng vấn, hãy duyệt và chọn phòng ban, hoặc loại ứng viên.'
      return managerSet ? 'Đang chờ trưởng bộ phận quyết định sau buổi phỏng vấn.' : 'Chưa có lịch phỏng vấn với trưởng bộ phận.'
    case 'OFFERED':
      return canManage ? 'Tạo và gửi thư mời ở mục Thư mời nhận việc bên dưới.' : 'Nhân viên tuyển dụng đang làm thư mời nhận việc.'
    case 'HIRED':
      return 'Ứng viên đã nhận việc. Không còn việc nào ở đơn này.'
    case 'OFFER_DECLINED':
      return 'Ứng viên đã từ chối nhận việc.'
    case 'TRANSFERRED':
      return 'Đơn này đã được chuyển sang tin khác.'
    case 'REJECTED':
      return 'Ứng viên đã bị loại.'
  }
}

const PATH: Stage[] = ['NEW', 'CV_SCREENING', 'CV_PASSED', 'TECHNICAL_INTERVIEW', 'TECH_PASSED', 'HM_INTERVIEW', 'OFFERED', 'HIRED']

/** Where the application is on the way to being hired. A closed one stays at the last stage it reached. */
function Progress({ status, transitions }: Pick<ApplicationDetail, 'status' | 'transitions'>) {
  const open = PATH.includes(status)
  const reached = open ? PATH.indexOf(status) : Math.max(0, ...transitions.map((step) => PATH.indexOf(step.toStatus)))
  return (
    <ol aria-label="Tiến trình" className="grid grid-cols-8 gap-1">
      {PATH.map((stage, index) => (
        <li key={stage} aria-current={open && index === reached ? 'step' : undefined} className="grid content-start gap-1.5">
          <span aria-hidden className={cn('h-1.5 rounded-full', index > reached ? 'bg-slate-200' : !open ? 'bg-slate-400' : index === reached ? 'bg-primary' : 'bg-emerald-600')} />
          <span className={cn('hidden text-xs sm:block', open && index === reached ? 'font-semibold text-primary' : index <= reached ? 'text-foreground' : 'text-muted-foreground')}>{STAGES[stage]}</span>
        </li>
      ))}
    </ol>
  )
}
