import { ArrowLeft, Columns3, Pencil, Sparkles } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { RichTextView } from '@/components/rich-text'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useUser } from '@/features/directory/api'
import { errorMessage } from '@/lib/api'
import { formatDate, formatSalary } from '@/lib/format'
import { humanize } from '@/lib/labels'
import { useSessionUser } from '@/lib/session'
import { useJob, useJobAction } from './api'
import { DeleteJobDialog, PublishDialog, RejectJobDialog } from './job-dialogs'
import { JobStatusBadge } from './job-status-badge'
import type { Job, JobAction } from './types'

export function JobDetailPage() {
  const { data: job, error } = useJob(Number(useParams().id))
  if (error && !job) {
    return (
      <div className="grid justify-items-center gap-3 py-24 text-center">
        <h1 className="text-lg font-semibold">Không mở được tin tuyển dụng này</h1>
        <p className="text-sm text-muted-foreground">{errorMessage(error)}</p>
        <Button asChild variant="outline">
          <Link to="/jobs">Về danh sách tin</Link>
        </Button>
      </div>
    )
  }
  if (!job) return <Skeleton className="h-120" />
  return <JobDetail job={job} />
}

function JobDetail({ job }: { job: Job }) {
  const manager = useUser(job.hiringManagerId)
  const recruiter = useUser(job.recruiterId)
  const canMatch = useSessionUser()?.role !== 'HIRING_MANAGER'
  return (
    <div className="grid grid-cols-1 gap-6">
      <header className="grid gap-3">
        <Link to="/jobs" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Về danh sách tin
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="grid gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{job.title}</h1>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <JobStatusBadge status={job.status} />#{job.id}
              {job.department?.name && <span>{job.department.name}</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link to={`/pipeline?jobId=${job.id}`}>
                <Columns3 /> Xem quy trình
              </Link>
            </Button>
            {canMatch && (
              <Button asChild variant="outline">
                <Link to={`/jobs/${job.id}/matching`}>
                  <Sparkles /> Độ phù hợp
                </Link>
              </Button>
            )}
            <JobActions job={job} />
          </div>
        </div>
        {job.rejectionReason && (
          <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">
            <strong className="font-semibold">Trưởng bộ phận từ chối:</strong> {job.rejectionReason}
          </p>
        )}
      </header>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="grid grid-cols-1 gap-6 rounded-xl border bg-card p-6 shadow-xs">
          <div className="grid gap-3">
            <h2 className="font-semibold">Mô tả công việc</h2>
            {job.description ? <RichTextView html={job.description} /> : <p className="text-sm text-muted-foreground">Chưa có mô tả.</p>}
          </div>
          <SkillList title="Kỹ năng bắt buộc" skills={job.skills.filter((skill) => skill.level === 'REQUIRED')} />
          <SkillList title="Kỹ năng ưu tiên" skills={job.skills.filter((skill) => skill.level === 'PREFERRED')} />
        </section>
        <dl className="grid gap-4 rounded-xl border bg-card p-6 text-sm shadow-xs">
          <Fact label="Đã tuyển">
            {job.hiredCount} trên {job.positionsCount}
            {job.reservedCount > 0 && ` · ${job.reservedCount} chỗ đang giữ cho thư mời đã gửi`}
          </Fact>
          <Fact label="Số đơn">{job.applicationCount}</Fact>
          <Fact label="Hình thức làm việc">{job.employmentType ? humanize(job.employmentType) : '—'}</Fact>
          <Fact label="Địa điểm">{job.location ?? '—'}</Fact>
          <Fact label="Kinh nghiệm tối thiểu">{job.minExperienceYears ? `${job.minExperienceYears} năm` : 'Không yêu cầu'}</Fact>
          <Fact label="Mức lương">{formatSalary(job) ?? 'Chưa ghi'}</Fact>
          <Fact label="Mức ưu tiên">{humanize(job.priority)}</Fact>
          <Fact label="Hạn nộp đơn">{formatDate(job.deadline)}</Fact>
          <Fact label="Ngày đăng">{formatDate(job.publishedAt)}</Fact>
          <Fact label="Trưởng bộ phận">{manager.data?.fullName ?? '—'}</Fact>
          <Fact label="Nhân viên tuyển dụng">{recruiter.data?.fullName ?? '—'}</Fact>
        </dl>
      </div>
    </div>
  )
}

function SkillList({ title, skills }: { title: string; skills: Job['skills'] }) {
  return (
    <div className="grid gap-3">
      <h2 className="font-semibold">{title}</h2>
      {skills.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {skills.map((skill) => (
            <li key={skill.id} className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
              {skill.name}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Chưa có kỹ năng nào.</p>
      )}
    </div>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  )
}

function JobActions({ job }: { job: Job }) {
  const user = useSessionUser()
  const navigate = useNavigate()
  const action = useJobAction()
  const [dialog, setDialog] = useState<'publish' | 'delete' | 'reject' | null>(null)
  const close = () => setDialog(null)
  const run = (name: JobAction, done: string) =>
    action.mutate(
      { id: job.id, action: name },
      { onSuccess: ({ message }) => toast.success(message ?? done), onError: (cause) => toast.error(errorMessage(cause)) },
    )
  const button = (name: JobAction, label: string, done: string, variant: 'default' | 'outline' | 'success' = 'outline') => (
    <Button variant={variant} disabled={action.isPending} onClick={() => run(name, done)}>
      {label}
    </Button>
  )

  if (user?.role === 'HIRING_MANAGER') {
    if (job.status !== 'PENDING_APPROVAL' || job.hiringManagerId !== user.id) return null
    return (
      <div className="flex gap-2">
        <Button variant="outline" className="text-destructive" onClick={() => setDialog('reject')}>
          Từ chối
        </Button>
        {button('approve', 'Duyệt', 'Đã duyệt tin tuyển dụng.', 'success')}
        {dialog === 'reject' && <RejectJobDialog jobId={job.id} onClose={close} />}
      </div>
    )
  }

  return (
    <div className="flex flex-wrap gap-2">
      {job.status === 'DRAFT' && job.applicationCount === 0 && (
        <Button variant="ghost" className="text-destructive" onClick={() => setDialog('delete')}>
          Xóa
        </Button>
      )}
      {job.status === 'PUBLISHED' && button('unpublish', 'Gỡ tin', 'Đã gỡ tin khỏi trang tuyển dụng.')}
      {job.status === 'PUBLISHED' && button('close', 'Đóng tin', 'Đã đóng tin tuyển dụng.')}
      {job.status === 'CLOSED' && button('reopen', 'Mở lại', 'Đã mở lại tin thành bản nháp.', 'default')}
      {job.status !== 'CLOSED' && (
        <Button asChild variant="outline">
          <Link to={`/jobs/${job.id}/edit`}>
            <Pencil /> Sửa
          </Link>
        </Button>
      )}
      {job.status === 'DRAFT' && !job.readyToPublish && button('submit', 'Gửi duyệt', 'Đã gửi tin đi duyệt.', 'default')}
      {job.status === 'DRAFT' && job.readyToPublish && (
        <Button variant="success" onClick={() => setDialog('publish')}>
          Đăng tin
        </Button>
      )}
      {dialog === 'publish' && <PublishDialog jobId={job.id} onClose={close} />}
      {dialog === 'delete' && <DeleteJobDialog jobId={job.id} title={job.title} onClose={close} onDeleted={() => navigate('/jobs')} />}
    </div>
  )
}
