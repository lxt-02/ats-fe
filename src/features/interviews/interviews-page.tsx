import { CalendarDays, Send } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { SelectionBar } from '@/components/ui/selection-bar'
import { DateFilters, FilterBar, SelectFilter } from '@/components/ui/filter-bar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTable, type Column } from '@/components/ui/data-table'
import { Field } from '@/components/ui/field'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { JobFilter } from '@/features/jobs/job-filter'
import { FormDialog } from '@/features/pipeline/form-dialog'
import { formatDateTime } from '@/lib/format'
import { humanize } from '@/lib/labels'
import { useSessionUser } from '@/lib/session'
import { useUrlFilters } from '@/lib/use-url-filters'
import { batchSummary, ROUNDS, useInterviewList, useSendInterviewResults, type InterviewItem } from './api'
import { InterviewTabs } from './interview-tabs'

const choices = (values: Record<string, string>) => Object.entries(values).map(([value, label]) => ({ value, label }))
const ROUND_FILTER = choices(ROUNDS)
const STATUS_FILTER = choices({ SCHEDULED: 'Sắp diễn ra', COMPLETED: 'Đã xong', CANCELLED: 'Đã hủy' })
const RESULT_FILTER = choices({ PASS: 'Đạt', FAIL: 'Không đạt' })
const SORT = [
  { value: 'scheduledAt,desc', label: 'Mới nhất trước' },
  { value: 'scheduledAt,asc', label: 'Sớm nhất trước' },
  { value: 'score,desc', label: 'Điểm cao nhất' },
]

const COLUMNS: Column<InterviewItem>[] = [
  {
    header: 'Ứng viên',
    cell: (item) => (
      <>
        <Link to={`/applications/${item.applicationId}`} className="font-medium hover:text-primary hover:underline">
          {item.candidateName ?? 'Ứng viên chưa có tên'}
        </Link>
        <p className="text-xs text-muted-foreground">{item.jobTitle}</p>
      </>
    ),
  },
  { header: 'Vòng', cell: (item) => ROUNDS[item.round] },
  { header: 'Thời gian', cell: (item) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(item.scheduledAt)}</span> },
  { header: 'Người phỏng vấn', cell: (item) => item.interviewer.name },
  { header: 'Trạng thái', cell: (item) => <Badge tone={item.status === 'SCHEDULED' ? 'info' : 'neutral'}>{humanize(item.status)}</Badge> },
  { header: 'Kết quả', cell: ({ notes }) => (notes?.result ? <Badge tone={notes.result === 'PASS' ? 'good' : 'bad'}>{humanize(notes.result)}</Badge> : '—') },
  { header: 'Điểm', right: true, cell: ({ notes }) => notes?.score ?? '—' },
]

/** UC-02.13 View interviewed candidates and UC-02.14 Send interview results */
export function InterviewsPage() {
  const canSend = useSessionUser()?.role !== 'HIRING_MANAGER'
  const { values, set, clear, page, setPage } = useUrlFilters('jobId', 'round', 'status', 'result', 'from', 'to', 'sort')
  const interviews = useInterviewList({ ...values, sort: values.sort || SORT[0].value, page })
  const [selected, setSelected] = useState<number[]>([])
  const [confirming, setConfirming] = useState(false)
  const send = useSendInterviewResults()

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Phỏng vấn" description="Lịch phỏng vấn và kết quả" />
      <InterviewTabs />
      <FilterBar onClear={clear}>
        <JobFilter value={values.jobId} onChange={(value) => set('jobId', value)} allLabel="Mọi tin tuyển dụng" />
        <SelectFilter label="Vòng" all="Mọi vòng" value={values.round} onChange={(value) => set('round', value)} options={ROUND_FILTER} />
        <SelectFilter label="Trạng thái" all="Mọi trạng thái" value={values.status} onChange={(value) => set('status', value)} options={STATUS_FILTER} />
        <SelectFilter label="Kết quả" all="Mọi kết quả" value={values.result} onChange={(value) => set('result', value)} options={RESULT_FILTER} />
        <DateFilters from={values.from} to={values.to} onChange={set} />
        <Field label="Sắp xếp">{(control) => <Select {...control} value={values.sort || SORT[0].value} onValueChange={(value) => set('sort', value)} options={SORT} />}</Field>
      </FilterBar>
      {canSend && (
        <SelectionBar count={selected.length} noun="buổi phỏng vấn" hint="Tích chọn các buổi phỏng vấn kỹ thuật đã có kết quả để gửi email cho ứng viên." onClear={() => setSelected([])}>
          <Button size="sm" onClick={() => setConfirming(true)}>
            <Send /> Gửi kết quả
          </Button>
        </SelectionBar>
      )}
      <DataTable
        columns={COLUMNS}
        query={interviews}
        rowKey={(item) => item.id}
        noun="buổi phỏng vấn"
        empty={{ title: 'Không tìm thấy buổi phỏng vấn nào.', text: 'Hãy lên lịch từ đơn ứng tuyển, hoặc đổi bộ lọc.', icon: CalendarDays }}
        onPage={setPage}
        selection={
          canSend
            ? {
                selected,
                onChange: setSelected,
                label: (item) => `${item.candidateName ?? item.applicationCode}, ${ROUNDS[item.round]}`,
                disabled: (item) => item.round !== 'TECHNICAL' || !item.notes?.result,
              }
            : undefined
        }
      />
      {confirming && (
        <FormDialog
          title={`Gửi kết quả cho ${selected.length} ứng viên?`}
          description="Mỗi ứng viên nhận email Đạt hoặc Không đạt theo mẫu hiện tại."
          submitLabel="Gửi kết quả"
          pending={send.isPending}
          error={send.error}
          onClose={() => {
            setConfirming(false)
            send.reset()
          }}
          onSubmit={() =>
            send.mutate(selected, {
              onSuccess: (result) => {
                toast.success(batchSummary(result))
                setSelected([])
                setConfirming(false)
              },
            })
          }
        />
      )}
    </div>
  )
}
