import { BriefcaseBusiness, CalendarDays, CircleCheck, ClipboardCheck, Columns3, Plus, Signature, TriangleAlert, Upload, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/state'
import { ROUNDS, useInterviewList } from '@/features/interviews/api'
import { useJobs, useJobStats } from '@/features/jobs/api'
import { usePendingApprovals } from '@/features/offers/api'
import { STAGES } from '@/features/pipeline/types'
import { useOverdueApplications } from '@/features/sla/api'
import { businessToday, formatDate, formatDateTime, formatMoney } from '@/lib/format'
import { useSessionUser } from '@/lib/session'
import { cn } from '@/lib/utils'

const SHOWN = 5

/** First page after signing in: what needs attention today, each line one click from the place to do it. */
export function OverviewPage() {
  const user = useSessionUser()
  const isManager = user?.role === 'HIRING_MANAGER'
  const overdue = useOverdueApplications(1)
  const interviews = useInterviewList({ jobId: '', round: '', status: 'SCHEDULED', result: '', from: businessToday(), to: '', sort: 'scheduledAt,asc', page: 1 })
  const stats = useJobStats()
  const pending = useJobs({ keyword: '', status: 'PENDING_APPROVAL', page: 1 })
  const published = useJobs({ keyword: '', status: 'PUBLISHED', page: 1 })

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title={`Chào ${user?.fullName ?? 'bạn'}`} description={`Việc cần làm hôm nay, ${formatDate(businessToday())}`}>
        {!isManager && (
          <>
            <Button asChild variant="outline">
              <Link to="/candidates/import">
                <Upload /> Nhập CV
              </Link>
            </Button>
            <Button asChild>
              <Link to="/jobs/new">
                <Plus /> Tạo tin mới
              </Link>
            </Button>
          </>
        )}
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile to="/overdue" icon={TriangleAlert} label="Đơn trễ, sắp trễ hạn" value={overdue.data?.totalElements} tone="bad" />
        <Tile to={`/interviews?status=SCHEDULED&from=${businessToday()}&sort=scheduledAt,asc`} icon={CalendarDays} label="Phỏng vấn sắp tới" value={interviews.data?.totalElements} tone="info" />
        <Tile to="/jobs?status=PENDING_APPROVAL" icon={ClipboardCheck} label="Tin chờ duyệt" value={stats.data?.pendingApproval} tone="warning" />
        <Tile to="/jobs?status=PUBLISHED" icon={BriefcaseBusiness} label="Tin đang đăng" value={stats.data?.published} tone="good" />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        {isManager && <OffersToApprove />}
        <Tasks title="Đơn trễ hoặc sắp trễ hạn" all="/overdue" query={overdue} empty="Không có đơn nào trễ hạn.">
          {(item) => (
            <Task key={item.applicationId} to={`/applications/${item.applicationId}`} title={item.candidateName ?? item.applicationCode} detail={`${item.jobTitle} · ${STAGES[item.stage]}`}>
              <span className={cn('text-xs font-medium', item.overdue ? 'text-destructive' : 'text-amber-800')}>Hạn {formatDateTime(item.dueAt)}</span>
            </Task>
          )}
        </Tasks>
        <Tasks title="Phỏng vấn sắp tới" all={`/interviews?status=SCHEDULED&from=${businessToday()}&sort=scheduledAt,asc`} query={interviews} empty="Chưa có buổi phỏng vấn nào sắp tới.">
          {(item) => (
            <Task key={item.id} to={`/applications/${item.applicationId}`} title={item.candidateName ?? item.applicationCode} detail={`${item.jobTitle} · Vòng ${ROUNDS[item.round].toLowerCase()}`}>
              <span className="text-xs font-medium">{formatDateTime(item.scheduledAt)}</span>
            </Task>
          )}
        </Tasks>
        <Tasks
          title={isManager ? 'Tin chờ bạn duyệt' : 'Tin đang chờ trưởng bộ phận duyệt'}
          all="/jobs?status=PENDING_APPROVAL"
          query={pending}
          empty="Không có tin nào chờ duyệt."
        >
          {(job) => (
            <Task key={job.id} to={`/jobs/${job.id}`} title={job.title} detail={job.department?.name ?? 'Chưa chọn phòng ban'}>
              <span className="text-xs text-muted-foreground">Tạo ngày {formatDate(job.createdAt)}</span>
            </Task>
          )}
        </Tasks>
        <Tasks title="Tin đang đăng" all="/jobs?status=PUBLISHED" query={published} empty="Chưa có tin nào đang đăng.">
          {(job) => (
            <Task key={job.id} to={`/pipeline?jobId=${job.id}`} title={job.title} detail={job.deadline ? `Nhận đơn đến ${formatDate(job.deadline)}` : 'Không có hạn nộp'}>
              <span className="flex items-center gap-1.5 text-xs font-medium">
                <Columns3 className="size-3.5 text-muted-foreground" /> {job.applicationCount} đơn
              </span>
            </Task>
          )}
        </Tasks>
      </div>
    </div>
  )
}

function OffersToApprove() {
  const { data, error, refetch } = usePendingApprovals()
  return (
    <Tasks title="Thư mời chờ bạn duyệt" all="/offer-approvals" query={{ data: data && { items: data, totalElements: data.length }, error, refetch }} empty="Không có thư mời nào chờ bạn duyệt.">
      {(offer) => (
        <Task key={offer.id} to="/offer-approvals" title={offer.candidateName ?? `Thư mời số ${offer.id}`} detail={offer.jobTitle}>
          <span className="flex items-center gap-1.5 text-xs font-medium">
            <Signature className="size-3.5 text-muted-foreground" /> {offer.baseSalary !== null && offer.currency ? formatMoney(offer.baseSalary, offer.currency) : 'Chờ duyệt'}
          </span>
        </Task>
      )}
    </Tasks>
  )
}

const TONES = {
  bad: 'bg-red-50 text-red-700',
  info: 'bg-blue-50 text-blue-700',
  warning: 'bg-amber-50 text-amber-800',
  good: 'bg-emerald-50 text-emerald-700',
}

function Tile({ to, icon: Icon, label, value, tone }: { to: string; icon: LucideIcon; label: string; value: number | undefined; tone: keyof typeof TONES }) {
  return (
    <Link to={to} className="flex items-center gap-3 rounded-xl border bg-card p-4 shadow-xs transition-colors outline-none hover:border-primary/50 focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-lg', TONES[value === 0 ? 'good' : tone])}>
        <Icon className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-2xl leading-tight font-semibold tabular-nums">{value ?? '–'}</span>
        <span className="block text-sm text-muted-foreground">{label}</span>
      </span>
    </Link>
  )
}

interface TasksProps<T> {
  title: string
  /** The page with all of them */
  all: string
  query: { data: { items: T[]; totalElements: number } | undefined; error: unknown; refetch: () => unknown }
  empty: string
  children: (item: T) => ReactNode
}

function Tasks<T>({ title, all, query, empty, children }: TasksProps<T>) {
  const { data, error, refetch } = query
  return (
    <section aria-label={title} className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <header className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <h2 className="font-semibold">{title}</h2>
        {data && data.totalElements > 0 && (
          <Link to={all} className="text-sm whitespace-nowrap text-primary hover:underline">
            Xem tất cả ({data.totalElements})
          </Link>
        )}
      </header>
      {data ? (
        data.items.length > 0 ? (
          <ul className="divide-y">{data.items.slice(0, SHOWN).map(children)}</ul>
        ) : (
          <p className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground">
            <CircleCheck className="size-4 text-emerald-700" /> {empty}
          </p>
        )
      ) : error ? (
        <ErrorState title="Không tải được phần này" error={error} onRetry={refetch} />
      ) : (
        <Skeleton className="m-4 h-28" />
      )}
    </section>
  )
}

function Task({ to, title, detail, children }: { to: string; title: string; detail: string; children: ReactNode }) {
  return (
    <li>
      <Link to={to} className="flex items-center justify-between gap-4 px-4 py-3 outline-none hover:bg-muted/50 focus-visible:bg-muted">
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{title}</span>
          <span className="block truncate text-xs text-muted-foreground">{detail}</span>
        </span>
        <span className="shrink-0 text-right">{children}</span>
      </Link>
    </li>
  )
}
