import { ArrowLeft, Banknote, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { DateInput } from '@/components/ui/date-input'
import { DateFilters, FilterBar } from '@/components/ui/filter-bar'
import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import { DataTable } from '@/components/ui/data-table'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { useJobOptions } from '@/features/jobs/api'
import { FormDialog } from '@/features/pipeline/form-dialog'
import { businessToday, formatDate, formatMoney } from '@/lib/format'
import { useSessionUser } from '@/lib/session'
import { sourceCode, sourceLabel, SOURCES } from '@/lib/sources'
import { useUrlFilters } from '@/lib/use-url-filters'
import { useCosts, useDeleteCost, useSaveCost, type RecruitmentCost } from './api'

const NONE = 'none'
const vnd = (amount: number) => formatMoney(amount, 'VND')

/** Entered by hand: admins every cost, recruiters those of their own jobs. */
export function CostsPage() {
  const { values, set, clear } = useUrlFilters('from', 'to')
  const costs = useCosts(values)
  const [editing, setEditing] = useState<RecruitmentCost | 'new' | null>(null)
  const [deleting, setDeleting] = useState<RecruitmentCost | null>(null)
  const remove = useDeleteCost()
  const total = costs.data?.reduce((sum, item) => sum + item.amount, 0)
  return (
    <div className="grid grid-cols-1 gap-6">
      <Link to="/reports" className="flex items-center gap-1.5 justify-self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Báo cáo
      </Link>
      <PageHeader title="Chi phí tuyển dụng" description="Phí đăng tin, dịch vụ tuyển dụng, sự kiện và thưởng giới thiệu. Báo cáo dùng số này để tính chi phí cho mỗi người tuyển được.">
        <Button onClick={() => setEditing('new')}>
          <Plus /> Thêm chi phí
        </Button>
      </PageHeader>
      <FilterBar onClear={clear}>
        <DateFilters from={values.from} to={values.to} onChange={set} />
        {total !== undefined && (
          <p className="self-center text-sm sm:self-end sm:pb-2.5">
            Tổng: <span className="font-semibold tabular-nums">{vnd(total)}</span>
          </p>
        )}
      </FilterBar>
      <DataTable
        query={costs}
        rowKey={(item) => item.id}
        noun="khoản chi"
        empty={{ title: 'Không có khoản chi nào.', text: 'Hãy thêm các khoản đã chi để biết chi phí cho mỗi người tuyển được.', icon: Banknote }}
        columns={[
          { header: 'Ngày', cell: (item) => <span className="tabular-nums">{formatDate(item.date)}</span> },
          {
            header: 'Tin tuyển dụng',
            cell: (item) => (
              <>
                <p className="font-medium">{item.jobId === null ? 'Mọi tin tuyển dụng' : (item.jobTitle ?? `Tin số ${item.jobId}`)}</p>
                {item.description && <p className="text-xs text-muted-foreground">{item.description}</p>}
              </>
            ),
          },
          { header: 'Nguồn', cell: (item) => sourceLabel(item.source) },
          { header: 'Số tiền', right: true, cell: (item) => vnd(item.amount) },
          {
            header: 'Thao tác',
            right: true,
            cell: (item) => (
              <>
                <Button size="sm" variant="ghost" aria-label={`Sửa khoản chi ngày ${formatDate(item.date)}`} onClick={() => setEditing(item)}>
                  Sửa
                </Button>
                <Button size="sm" variant="ghost" className="text-destructive" aria-label={`Xóa khoản chi ngày ${formatDate(item.date)}`} onClick={() => setDeleting(item)}>
                  Xóa
                </Button>
              </>
            ),
          },
        ]}
      />
      {editing && <CostDialog cost={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <FormDialog
          title="Xóa khoản chi này?"
          description={`${vnd(deleting.amount)} ngày ${formatDate(deleting.date)}. Báo cáo sẽ không tính khoản này nữa.`}
          submitLabel="Xóa"
          destructive
          pending={remove.isPending}
          error={remove.error}
          onClose={() => {
            setDeleting(null)
            remove.reset()
          }}
          onSubmit={() =>
            remove.mutate(deleting.id, {
              onSuccess: () => {
                toast.success('Đã xóa khoản chi.')
                setDeleting(null)
              },
            })
          }
        />
      )}
    </div>
  )
}

function CostDialog({ cost, onClose }: { cost: RecruitmentCost | null; onClose: () => void }) {
  const isAdmin = useSessionUser()?.role === 'ADMIN'
  const today = businessToday()
  const [date, setDate] = useState(cost?.date ?? today)
  const [amount, setAmount] = useState(cost ? String(cost.amount) : '')
  const [source, setSource] = useState(cost?.source ? sourceCode(cost.source) : NONE)
  const [jobId, setJobId] = useState(cost?.jobId ? String(cost.jobId) : isAdmin ? NONE : '')
  const [description, setDescription] = useState(cost?.description ?? '')
  const jobs = useJobOptions()
  const save = useSaveCost()

  const jobOptions = (jobs.data ?? []).map((job) => ({ value: String(job.id), label: job.title }))
  // The job may be older than the newest 100, and the source may be one from a tracked link.
  if (cost?.jobId && !jobOptions.some((item) => item.value === String(cost.jobId))) jobOptions.unshift({ value: String(cost.jobId), label: cost.jobTitle ?? `Tin số ${cost.jobId}` })
  const sources = [{ value: NONE, label: 'Không thuộc nguồn nào' }, ...SOURCES]
  if (!sources.some((item) => item.value === source)) sources.push({ value: source, label: sourceLabel(source) })

  const value = Number(amount)
  return (
    <FormDialog
      title={cost ? 'Sửa chi phí' : 'Thêm chi phí'}
      submitLabel="Lưu"
      disabled={!date || date > today || !(value > 0) || !jobId}
      pending={save.isPending}
      error={save.error}
      onClose={onClose}
      onSubmit={() =>
        save.mutate(
          { id: cost?.id, date, amount: value, source: source === NONE ? null : source, jobId: jobId === NONE ? null : Number(jobId), description: description.trim() || null },
          {
            onSuccess: () => {
              toast.success('Đã lưu chi phí.')
              onClose()
            },
          },
        )
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ngày" required error={date > today ? 'Chọn hôm nay hoặc một ngày trước đó.' : undefined}>
          {(control) => <DateInput {...control} max={today} value={date} onChange={setDate} />}
        </Field>
        <Field label="Số tiền (VND)" required hint={value > 0 ? vnd(value) : undefined}>
          {(control) => <Input {...control} type="number" min={1} max={9_999_999_999_999} value={amount} onChange={(event) => setAmount(event.target.value)} />}
        </Field>
      </div>
      <Field label="Tin tuyển dụng" required>
        {(control) => (
          <Combobox
            {...control}
            value={jobId}
            onValueChange={setJobId}
            options={isAdmin ? [{ value: NONE, label: 'Mọi tin tuyển dụng' }, ...jobOptions] : jobOptions}
            placeholder="Chọn tin tuyển dụng"
            searchPlaceholder="Tìm tin tuyển dụng..."
            emptyText="Không tìm thấy tin tuyển dụng."
          />
        )}
      </Field>
      <Field label="Nguồn">{(control) => <Select {...control} value={source} onValueChange={setSource} options={sources} />}</Field>
      <Field label="Mô tả">{(control) => <Textarea {...control} maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} />}</Field>
    </FormDialog>
  )
}
