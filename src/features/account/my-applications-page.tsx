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
  UNDER_REVIEW: { label: 'Đang xem xét', tone: 'info' },
  INTERVIEWING: { label: 'Đang phỏng vấn', tone: 'info' },
  OFFERED: { label: 'Có thư mời nhận việc', tone: 'good' },
  HIRED: { label: 'Đã nhận việc', tone: 'good' },
  OFFER_DECLINED: { label: 'Bạn đã từ chối thư mời', tone: 'neutral' },
  TRANSFERRED: { label: 'Đã chuyển sang vị trí khác', tone: 'neutral' },
  NOT_SELECTED: { label: 'Không được chọn', tone: 'neutral' },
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
        <h1 className="text-[28px] font-bold tracking-tight">Đơn ứng tuyển của tôi</h1>
        <p className="text-sm text-muted-foreground">Các đơn đã nộp bằng địa chỉ {user.email}</p>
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
                    {item.applicationCode} · Nộp ngày {formatDate(item.appliedAt)}
                  </p>
                </div>
                <Badge tone={STATUS[item.status].tone}>{STATUS[item.status].label}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={FileText} title="Bạn chưa có đơn nào">
            <Button asChild variant="outline-primary">
              <Link to="/careers">Xem việc đang tuyển</Link>
            </Button>
          </EmptyState>
        )
      ) : error ? (
        error instanceof ApiError && error.rule === 'APPLICATION_R9' ? (
          <EmptyState icon={MailCheck} title="Hãy xác nhận địa chỉ email">
            <p className="mb-4">Chúng tôi đã gửi một link tới {user.email}. Mở link đó để xem các đơn của bạn.</p>
            <Button
              variant="outline"
              loading={resend.isPending}
              onClick={() => resend.mutate(undefined, { onSuccess: () => toast.success(`Đã gửi link mới tới ${user.email}.`), onError: toastError })}
            >
              Gửi lại link
            </Button>
          </EmptyState>
        ) : (
          <ErrorState title="Không tải được các đơn của bạn" error={error} onRetry={refetch} />
        )
      ) : (
        <Skeleton className="h-40" />
      )}
      <p className="text-sm text-muted-foreground">
        Để nhận bản sao hoặc xóa dữ liệu của bạn, hãy mở{' '}
        <Link to="/personal-data" className="text-primary hover:underline">
          Dữ liệu cá nhân của tôi
        </Link>
        .
      </p>
    </div>
  )
}
