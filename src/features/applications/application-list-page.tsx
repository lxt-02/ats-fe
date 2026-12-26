import { FileText, Send } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { SelectionBar } from '@/components/ui/selection-bar'
import { FilterBar } from '@/components/ui/filter-bar'
import { Button } from '@/components/ui/button'
import { DataTable, type Column } from '@/components/ui/data-table'
import { Field } from '@/components/ui/field'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { useSendDecisions } from '@/features/emails/api'
import { batchSummary } from '@/features/interviews/api'
import { useJobOptions } from '@/features/jobs/api'
import { JobFilter } from '@/features/jobs/job-filter'
import { FormDialog, NoteField } from '@/features/pipeline/form-dialog'
import { StageBadge } from '@/features/pipeline/stage-badge'
import type { Stage } from '@/features/pipeline/types'
import { request, type Page } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { useSessionUser } from '@/lib/session'
import { sourceLabel } from '@/lib/sources'
import { useUrlFilters } from '@/lib/use-url-filters'

interface ApplicationItem {
  id: number
  code: string
  candidateName: string | null
  candidateEmail: string | null
  status: Stage
  source: string | null
  appliedAt: string
}

function useApplications(jobId: string, page: number) {
  return useQuery({
    queryKey: ['pipeline', 'applications', jobId, page],
    queryFn: () => request<Page<ApplicationItem>>('/applications', { query: { jobId, page, size: 20 } }),
    placeholderData: keepPreviousData,
    enabled: !!jobId,
  })
}

const COLUMNS: Column<ApplicationItem>[] = [
  {
    header: 'Ứng viên',
    cell: (item) => (
      <>
        <Link to={`/applications/${item.id}`} className="font-medium hover:text-primary hover:underline">
          {item.candidateName ?? 'Ứng viên chưa có tên'}
        </Link>
        <p className="text-xs text-muted-foreground">{item.candidateEmail}</p>
      </>
    ),
  },
  { header: 'Mã đơn', cell: (item) => item.code },
  { header: 'Bước', cell: (item) => <StageBadge stage={item.status} /> },
  { header: 'Nguồn', cell: (item) => sourceLabel(item.source) },
  { header: 'Ngày nộp', cell: (item) => formatDate(item.appliedAt) },
]

const DECISIONS = [
  { value: 'REJECTION', label: 'Không đạt: ứng viên không được chọn' },
  { value: 'PROGRESSION', label: 'Đi tiếp: ứng viên vào vòng kế tiếp' },
]

/** Applications of a job, with UC-02.17 Send automated decisions */
export function ApplicationListPage() {
  const canSend = useSessionUser()?.role !== 'HIRING_MANAGER'
  const { values, set, page, setPage } = useUrlFilters('jobId')
  const jobs = useJobOptions()
  const jobId = values.jobId || String(jobs.data?.[0]?.id ?? '')
  const applications = useApplications(jobId, page)
  const [selected, setSelected] = useState<number[]>([])
  const [sending, setSending] = useState(false)

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Đơn ứng tuyển" description="Mọi đơn của một tin tuyển dụng" />
      <FilterBar>
        <JobFilter
          value={jobId}
          onChange={(value) => {
            set('jobId', value)
            setSelected([])
          }}
        />
      </FilterBar>
      {canSend && (
        <SelectionBar count={selected.length} noun="ứng viên" hint="Tích chọn ứng viên để gửi email kết quả cho nhiều người cùng lúc." onClear={() => setSelected([])}>
          <Button size="sm" onClick={() => setSending(true)}>
            <Send /> Gửi kết quả
          </Button>
        </SelectionBar>
      )}
      {jobs.data?.length === 0 ? (
        <p className="text-sm text-muted-foreground">Chưa có tin tuyển dụng nào.</p>
      ) : (
        <DataTable
          columns={COLUMNS}
          query={jobs.error ? { ...applications, error: jobs.error, refetch: jobs.refetch } : applications}
          rowKey={(item) => item.id}
          noun="đơn"
          empty={{ title: 'Chưa có đơn nào.', text: 'Đơn nộp từ trang tuyển dụng và CV được nhập vào sẽ hiện ở đây.', icon: FileText }}
          onPage={setPage}
          selection={canSend ? { selected, onChange: setSelected, label: (item) => item.candidateName ?? item.code } : undefined}
        />
      )}
      {sending && (
        <SendDecision
          applicationIds={selected}
          onClose={() => setSending(false)}
          onSent={() => {
            setSending(false)
            setSelected([])
          }}
        />
      )}
    </div>
  )
}

function SendDecision({ applicationIds, onClose, onSent }: { applicationIds: number[]; onClose: () => void; onSent: () => void }) {
  const [decision, setDecision] = useState<'REJECTION' | 'PROGRESSION'>('REJECTION')
  const [message, setMessage] = useState('')
  const send = useSendDecisions()
  return (
    <FormDialog
      title={`Gửi email cho ${applicationIds.length} ứng viên`}
      description="Ứng viên đang ở bước không khớp với kết quả sẽ được bỏ qua. Việc này không chuyển bước của ai."
      submitLabel="Gửi"
      pending={send.isPending}
      error={send.error}
      onClose={onClose}
      onSubmit={() =>
        send.mutate(
          { applicationIds, decision, message: decision === 'PROGRESSION' ? message.trim() || undefined : undefined },
          {
            onSuccess: (result) => {
              toast.success(batchSummary(result))
              onSent()
            },
          },
        )
      }
    >
      <Field label="Kết quả" required>
        {(control) => <Select {...control} value={decision} onValueChange={(value) => setDecision(value as typeof decision)} options={DECISIONS} />}
      </Field>
      {decision === 'PROGRESSION' && <NoteField label="Lời nhắn" value={message} onChange={setMessage} />}
    </FormDialog>
  )
}
