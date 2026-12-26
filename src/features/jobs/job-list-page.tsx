import { Briefcase, Ellipsis, Eye, EyeOff, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import { Skeleton } from '@/components/ui/skeleton'
import { errorMessage } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { humanize } from '@/lib/labels'
import { useSessionUser } from '@/lib/session'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { cn } from '@/lib/utils'
import { PAGE_SIZE, useBulkJobAction, useJobAction, useJobs, useJobStats } from './api'
import { DeleteJobDialog, PublishDialog } from './job-dialogs'
import { JobStatusBadge } from './job-status-badge'
import { JOB_STATUSES, type BulkAction, type JobListItem, type JobStats, type JobStatus } from './types'

const TABS: { status: JobStatus | null; label: string; count: keyof JobStats }[] = [
  { status: null, label: 'Tất cả', count: 'total' },
  { status: 'PUBLISHED', label: 'Đang đăng', count: 'published' },
  { status: 'DRAFT', label: 'Bản nháp', count: 'draft' },
  { status: 'PENDING_APPROVAL', label: 'Chờ duyệt', count: 'pendingApproval' },
  { status: 'CLOSED', label: 'Đã đóng', count: 'closed' },
]

export function JobListPage() {
  const canManage = useSessionUser()?.role !== 'HIRING_MANAGER'
  const [params, setParams] = useSearchParams()
  const status = JOB_STATUSES.find((value) => value === params.get('status')) ?? null
  const page = Math.max(1, Math.trunc(Number(params.get('page'))) || 1)
  const urlKeyword = params.get('q') ?? ''

  const [search, setSearch] = useState(urlKeyword)
  const keyword = useDebouncedValue(search.trim())
  useEffect(() => {
    setParams(
      (current) => {
        if ((current.get('q') ?? '') === keyword) return current
        const next = new URLSearchParams(current)
        if (keyword) next.set('q', keyword)
        else next.delete('q')
        next.delete('page')
        return next
      },
      { replace: true },
    )
  }, [keyword, setParams])

  const show = (nextStatus: JobStatus | null, nextPage: number) => {
    const next = new URLSearchParams(params)
    if (nextStatus) next.set('status', nextStatus)
    else next.delete('status')
    if (nextPage > 1) next.set('page', String(nextPage))
    else next.delete('page')
    setParams(next)
    setSelected([])
  }

  const stats = useJobStats()
  const jobs = useJobs({ keyword: urlKeyword, status, page })
  const items = jobs.data?.items ?? []

  // Deleting the last row of the last page leaves an empty page behind.
  const lastPage = jobs.data?.totalPages ?? page
  useEffect(() => {
    if (!jobs.isPlaceholderData && lastPage > 0 && page > lastPage) {
      setParams((current) => {
        const next = new URLSearchParams(current)
        next.set('page', String(lastPage))
        return next
      }, { replace: true })
    }
  }, [jobs.isPlaceholderData, lastPage, page, setParams])

  const [selected, setSelected] = useState<number[]>([])
  const selectedHere = items.filter((job) => selected.includes(job.id)).map((job) => job.id)
  const [dialog, setDialog] = useState<{ type: 'publish' | 'delete'; job: JobListItem } | null>(null)
  const [bulk, setBulk] = useState<BulkAction | null>(null)

  return (
    <div className="grid grid-cols-1 gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Tin tuyển dụng</h1>
          <p className="text-sm text-muted-foreground">
            {canManage ? 'Tạo, đăng và theo dõi các tin tuyển dụng của bạn' : 'Các tin tuyển dụng mà bạn là trưởng bộ phận'}
          </p>
        </div>
        {canManage && (
          <Button asChild>
            <Link to="/jobs/new">
              <Plus /> Tạo tin mới
            </Link>
          </Button>
        )}
      </header>

      <section className="overflow-hidden rounded-xl border bg-card shadow-xs">
        <div className="flex flex-wrap items-center gap-3 border-b p-3">
          <div role="group" aria-label="Lọc theo trạng thái" className="flex max-w-full gap-1 overflow-x-auto p-0.5">
            {TABS.map((tab) => (
              <button
                key={tab.label}
                type="button"
                aria-pressed={status === tab.status}
                onClick={() => show(tab.status, 1)}
                className={cn(
                  'relative rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  status === tab.status ? 'text-white' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {status === tab.status && (
                  <motion.span layoutId="job-status-tab" className="absolute inset-0 rounded-md bg-primary" transition={{ type: 'spring', bounce: 0.15, duration: 0.4 }} />
                )}
                <span className="relative">
                  {tab.label}
                  {stats.data && ` (${stats.data[tab.count]})`}
                </span>
              </button>
            ))}
          </div>
          <div className="ml-auto flex w-full gap-2 sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                aria-label="Tìm tin tuyển dụng"
                placeholder="Tìm tin tuyển dụng..."
                maxLength={200}
                className="pl-9"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>
        </div>

        {canManage && selectedHere.length > 0 && (
          <div role="region" aria-label="Các tin đã chọn" className="flex flex-wrap items-center gap-2 border-b bg-secondary px-4 py-2">
            <p className="mr-2 text-sm font-medium">Đã chọn {selectedHere.length} tin</p>
            <Button size="sm" onClick={() => setBulk('PUBLISH')}>
              Đăng tin
            </Button>
            <Button size="sm" variant="outline" onClick={() => setBulk('CLOSE')}>
              Đóng tin
            </Button>
            <Button size="sm" variant="outline" className="text-destructive" onClick={() => setBulk('DELETE')}>
              Xóa
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected([])}>
              Bỏ chọn
            </Button>
          </div>
        )}

        {jobs.error ? (
          <div className="grid justify-items-center gap-3 px-4 py-16 text-center">
            <p className="font-medium">Không tải được tin tuyển dụng</p>
            <p className="text-sm text-muted-foreground">{errorMessage(jobs.error)}</p>
            <Button variant="outline" onClick={() => jobs.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : jobs.data && items.length === 0 ? (
          <div className="grid justify-items-center gap-2 px-4 py-16 text-center">
            <Briefcase className="size-8 text-muted-foreground" />
            <p className="font-medium">Không tìm thấy tin tuyển dụng</p>
            <p className="text-sm text-muted-foreground">
              {urlKeyword || status ? 'Hãy thử từ khóa hoặc trạng thái khác.' : 'Tin tuyển dụng sẽ hiện ở đây sau khi được tạo.'}
            </p>
          </div>
        ) : (
          <div className={cn('overflow-x-auto transition-opacity', jobs.isPlaceholderData && 'opacity-60')}>
            <table className="w-full min-w-4xl text-sm">
              <thead className="bg-muted/60 text-left text-xs font-medium text-muted-foreground">
                <tr>
                  {canManage && (
                    <th className="w-12 py-3 pl-4">
                      <Checkbox
                        aria-label="Chọn mọi tin trên trang này"
                        checked={selectedHere.length === 0 ? false : selectedHere.length === items.length || 'indeterminate'}
                        onCheckedChange={(checked) => setSelected(checked === true ? items.map((job) => job.id) : [])}
                      />
                    </th>
                  )}
                  {['Tên công việc', 'Phòng ban', 'Trạng thái', 'Số đơn', 'Ngày đăng', 'Hạn nộp', 'Thao tác'].map((heading) => (
                    <th key={heading} scope="col" className={cn('px-4 py-3', (heading === 'Số đơn' || heading === 'Thao tác') && 'text-right')}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {!jobs.data &&
                  Array.from({ length: PAGE_SIZE }, (_, index) => (
                    <tr key={index}>
                      <td colSpan={8} className="px-4 py-3">
                        <Skeleton className="h-10" />
                      </td>
                    </tr>
                  ))}
                {items.map((job) => (
                  <tr key={job.id} className="transition-colors hover:bg-muted/40">
                    {canManage && (
                      <td className="py-3 pl-4">
                        <Checkbox
                          aria-label={`Chọn ${job.title}`}
                          checked={selected.includes(job.id)}
                          onCheckedChange={(checked) =>
                            setSelected(checked === true ? [...selected, job.id] : selected.filter((id) => id !== job.id))
                          }
                        />
                      </td>
                    )}
                    <td className="max-w-72 min-w-48 px-4 py-3">
                      <Link to={`/jobs/${job.id}`} className="font-medium hover:text-primary hover:underline">
                        {job.title}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        #{job.id}
                        {job.employmentType && ` · ${humanize(job.employmentType)}`}
                      </p>
                    </td>
                    <td className="px-4 py-3">{job.department?.name ?? '—'}</td>
                    <td className="px-4 py-3">
                      <JobStatusBadge status={job.status} />
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {job.applicationCount === 0 && (job.status === 'DRAFT' || job.status === 'PENDING_APPROVAL') ? '—' : job.applicationCount}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{formatDate(job.publishedAt)}</td>
                    <td className="px-4 py-3 tabular-nums">{formatDate(job.deadline)}</td>
                    <td className="px-4 py-3">
                      <RowActions job={job} canManage={canManage} onDialog={(type) => setDialog({ type, job })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {jobs.data && jobs.data.totalElements > 0 && (
          <Pagination noun="tin" size={PAGE_SIZE} page={jobs.data.page} totalPages={jobs.data.totalPages} total={jobs.data.totalElements} onPage={(next) => show(status, next)} />
        )}
      </section>

      {dialog?.type === 'publish' && <PublishDialog jobId={dialog.job.id} onClose={() => setDialog(null)} />}
      {dialog?.type === 'delete' && <DeleteJobDialog jobId={dialog.job.id} title={dialog.job.title} onClose={() => setDialog(null)} />}
      {bulk && <BulkDialog action={bulk} jobs={items.filter((job) => selectedHere.includes(job.id))} onClose={() => setBulk(null)} onDone={() => setSelected([])} />}
    </div>
  )
}

function RowActions({ job, canManage, onDialog }: { job: JobListItem; canManage: boolean; onDialog: (type: 'publish' | 'delete') => void }) {
  const action = useJobAction()
  const run = (name: 'unpublish' | 'reopen', done: string) =>
    action.mutate({ id: job.id, action: name }, { onSuccess: () => toast.success(done), onError: (cause) => toast.error(errorMessage(cause)) })

  if (!canManage) {
    return (
      <Button asChild size="sm" variant="outline">
        <Link to={`/jobs/${job.id}`}>{job.status === 'PENDING_APPROVAL' ? 'Xem và duyệt' : 'Xem'}</Link>
      </Button>
    )
  }
  const canDelete = job.status === 'DRAFT' && job.applicationCount === 0
  return (
    <div className="flex items-center justify-end gap-1">
      {job.status === 'DRAFT' && (
        <Button size="sm" onClick={() => onDialog('publish')}>
          Đăng tin
        </Button>
      )}
      {(job.status === 'PUBLISHED' || job.applicationCount > 0) && (
        <Button asChild size="sm" variant="outline">
          <Link to={`/pipeline?jobId=${job.id}`}>Xem ứng viên</Link>
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" aria-label={`Thao tác khác với ${job.title}`} loading={action.isPending}>
            {!action.isPending && <Ellipsis />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem asChild>
            <Link to={`/jobs/${job.id}`}>
              <Eye /> Xem chi tiết
            </Link>
          </DropdownMenuItem>
          {job.status !== 'CLOSED' && (
            <DropdownMenuItem asChild>
              <Link to={`/jobs/${job.id}/edit`}>
                <Pencil /> Sửa
              </Link>
            </DropdownMenuItem>
          )}
          {job.status === 'CLOSED' && (
            <DropdownMenuItem onSelect={() => run('reopen', 'Đã mở lại tin thành bản nháp.')}>
              <RotateCcw /> Mở lại
            </DropdownMenuItem>
          )}
          {job.status === 'PUBLISHED' && (
            <DropdownMenuItem onSelect={() => run('unpublish', 'Đã gỡ tin khỏi trang tuyển dụng.')}>
              <EyeOff /> Gỡ tin
            </DropdownMenuItem>
          )}
          {canDelete && (
            <DropdownMenuItem destructive onSelect={() => onDialog('delete')}>
              <Trash2 /> Xóa
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

function BulkDialog({ action, jobs, onClose, onDone }: { action: BulkAction; jobs: JobListItem[]; onClose: () => void; onDone: () => void }) {
  const bulk = useBulkJobAction()
  const verb = humanize(action)
  const [failures, setFailures] = useState<string[] | null>(null)

  const run = () =>
    bulk.mutate(
      { action, jobIds: jobs.map((job) => job.id) },
      {
        onSuccess: (result) => {
          onDone()
          if (result.succeeded > 0) toast.success(`${verb}: đã xong ${result.succeeded}.`)
          const failed = result.results.filter((item) => !item.success)
          if (failed.length === 0) return onClose()
          setFailures(failed.map((item) => `${titles.get(item.jobId) ?? `#${item.jobId}`}: ${item.message ?? 'chưa thay đổi'}`))
        },
        onError: (cause) => toast.error(errorMessage(cause)),
      },
    )
  // The list is refreshed and the selection cleared before the failures are shown.
  const [titles] = useState(() => new Map(jobs.map((job) => [job.id, job.title])))

  if (failures) {
    return (
      <Dialog open onOpenChange={onClose} title={`${failures.length} tin chưa thay đổi`} footer={<Button onClick={onClose}>Đã hiểu</Button>}>
        <ul className="grid list-disc gap-2 pl-5 text-sm">
          {failures.map((failure) => (
            <li key={failure}>{failure}</li>
          ))}
        </ul>
      </Dialog>
    )
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`${verb}: ${titles.size} tin?`}
      description={[...titles.values()].join(', ')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button variant={action === 'DELETE' ? 'destructive' : 'default'} loading={bulk.isPending} onClick={run}>
            {verb}
          </Button>
        </>
      }
    />
  )
}
