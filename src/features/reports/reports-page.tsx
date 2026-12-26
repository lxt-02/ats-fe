import { Banknote, ChartNoAxesColumn, Download, Printer } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { DateFilters, FilterBar, SelectFilter } from '@/components/ui/filter-bar'
import { Button } from '@/components/ui/button'
import { DataTable, type Column } from '@/components/ui/data-table'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/state'
import { useDepartments } from '@/features/directory/api'
import { JobFilter } from '@/features/jobs/job-filter'
import { formatMoney } from '@/lib/format'
import { humanize } from '@/lib/labels'
import { saveFile } from '@/lib/save-file'
import { useSessionUser } from '@/lib/session'
import { sourceLabel } from '@/lib/sources'
import { useUrlFilters } from '@/lib/use-url-filters'
import { cn } from '@/lib/utils'
import { usePipelineReport, useSourceReport, type GroupBy, type PipelineReport, type ReportFilter, type SourceRow } from './api'
import { BarList } from './bar-list'

const GROUPS = [
  { value: 'SOURCE', label: 'Theo nguồn' },
  { value: 'MEDIUM', label: 'Theo kênh' },
  { value: 'CAMPAIGN', label: 'Theo chiến dịch' },
]
const money = (amount: number | null | undefined) => (amount == null ? '—' : formatMoney(amount, 'VND'))
const percent = (rate: number | null) => (rate === null ? '—' : `${String(rate).replace('.', ',')}%`)

/** UC-03.5 Recruitment reports and UC-03.6 Sourcing metrics */
export function ReportsPage() {
  const { values, set, clear } = useUrlFilters('jobId', 'departmentId', 'from', 'to', 'groupBy')
  const { groupBy, ...filter } = values
  const canEnterCosts = useSessionUser()?.role !== 'HIRING_MANAGER'
  const departments = useDepartments()
  const report = usePipelineReport(filter)
  const exportAs = (format: 'XLSX' | 'CSV' | 'PDF') => {
    const query = new URLSearchParams(Object.entries({ ...filter, format }).filter(([, value]) => value))
    saveFile(`/reports/export?${query}`, `bao-cao-tuyen-dung.${format.toLowerCase()}`)
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Báo cáo" description="Tính trên mọi đơn của tin tuyển dụng và khoảng ngày đã chọn, đếm theo từng bước mà đơn đã tới">
        <div className="flex flex-wrap gap-2 print:hidden">
          {canEnterCosts && (
            <Button asChild variant="outline">
              <Link to="/reports/costs">
                <Banknote /> Chi phí
              </Link>
            </Button>
          )}
          <Button variant="outline" onClick={() => window.print()}>
            <Printer /> In
          </Button>
          <Button variant="outline" onClick={() => exportAs('PDF')}>
            <Download /> PDF
          </Button>
          <Button variant="outline" onClick={() => exportAs('CSV')}>
            <Download /> CSV
          </Button>
          <Button onClick={() => exportAs('XLSX')}>
            <Download /> Excel
          </Button>
        </div>
      </PageHeader>
      <FilterBar onClear={clear}>
        <JobFilter value={values.jobId} onChange={(value) => set('jobId', value)} allLabel="Mọi tin tuyển dụng" />
        <SelectFilter label="Phòng ban" all="Mọi phòng ban" value={values.departmentId} onChange={(value) => set('departmentId', value)} options={(departments.data ?? []).map((item) => ({ value: String(item.id), label: item.name }))} />
        <DateFilters from={values.from} to={values.to} onChange={set} labels={['Nộp từ ngày', 'Nộp đến ngày']} />
      </FilterBar>
      {report.data && !report.error ? (
        <div className={cn('grid grid-cols-1 gap-6 transition-opacity', report.isPlaceholderData && 'opacity-60')}>
          <Pipeline report={report.data} />
        </div>
      ) : report.error ? (
        <ErrorState title="Không tải được báo cáo" error={report.error} onRetry={report.refetch} />
      ) : (
        <Skeleton className="h-96" />
      )}
      <Sources filter={filter} groupBy={(GROUPS.find((item) => item.value === groupBy)?.value ?? 'SOURCE') as GroupBy} onGroupBy={(value) => set('groupBy', value)} />
    </div>
  )
}

function Pipeline({ report }: { report: PipelineReport }) {
  const { funnel, conversions, outcomes, teamAssignments, averageDaysToHire, totalApplications, totalCost, costPerHire } = report
  return (
    <>
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Figure label="Số đơn">{totalApplications}</Figure>
        <Figure label="Đã tuyển">{outcomes.HIRED ?? 0}</Figure>
        <Figure label="Đang xử lý">{outcomes.IN_PROGRESS ?? 0}</Figure>
        <Figure label="Số ngày trung bình để tuyển">{averageDaysToHire === null ? '—' : averageDaysToHire.toFixed(1)}</Figure>
        <Figure label="Chi phí tuyển dụng">{money(totalCost)}</Figure>
        <Figure label="Chi phí mỗi người tuyển được">{money(costPerHire)}</Figure>
      </dl>
      <Panel title="Số đơn đã tới từng bước">
        <BarList bars={funnel.map((item) => ({ key: item.stage, label: item.label, value: item.count, note: percent(item.percentOfApplications) }))} />
      </Panel>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Panel title="Tỉ lệ chuyển giữa các bước">
          <table className="text-sm">
            <tbody className="divide-y">
              {conversions.map((item) => (
                <tr key={item.key}>
                  <th scope="row" className="py-2 text-left font-normal">
                    {item.label}
                  </th>
                  <td className="py-2 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                    {item.to} trên {item.from}
                  </td>
                  <td className="w-20 py-2 text-right font-medium tabular-nums">{percent(item.rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <div className="grid grid-cols-1 gap-6">
          <Panel title="Tình trạng hiện tại của các đơn">
            <BarList bars={Object.entries(outcomes).map(([key, value]) => ({ key, label: humanize(key), value }))} />
          </Panel>
          <Panel title="Ứng viên đã duyệt theo phòng ban">
            {teamAssignments.length > 0 ? (
              <BarList bars={teamAssignments.map((item) => ({ key: String(item.departmentId), label: item.name ?? 'Phòng ban không rõ', value: item.candidates }))} />
            ) : (
              <p className="text-sm text-muted-foreground">Chưa có ứng viên nào được phân phòng ban.</p>
            )}
          </Panel>
        </div>
      </div>
    </>
  )
}

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 rounded-xl border bg-card p-5 shadow-xs">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold break-words sm:text-3xl">{children}</dd>
    </div>
  )
}

const number = (header: string, value: (row: SourceRow) => ReactNode): Column<SourceRow> => ({ header, cell: value, right: true })
const COLUMNS: Column<SourceRow>[] = [
  { header: 'Nguồn', cell: (row) => <span className="font-medium">{sourceLabel(row.source)}</span> },
  number('Số đơn', (row) => row.applications),
  number('Đạt CV', (row) => row.cvPassed),
  number('Đã phỏng vấn', (row) => row.interviewed),
  number('Mời nhận việc', (row) => row.offered),
  number('Đã tuyển', (row) => row.hired),
  number('Tỉ lệ đạt CV', (row) => percent(row.cvPassRate)),
  number('Tỉ lệ tuyển', (row) => percent(row.hireRate)),
]
const COST_COLUMNS = [number('Chi phí', (row) => money(row.cost)), number('Chi phí mỗi người', (row) => money(row.costPerHire))]

function Sources({ filter, groupBy, onGroupBy }: { filter: ReportFilter; groupBy: GroupBy; onGroupBy: (value: string) => void }) {
  const report = useSourceReport(filter, groupBy)
  const rows = report.data?.rows
  return (
    <section className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Ứng viên đến từ đâu</h2>
        <div className="w-44">
          <Select aria-label="Nhóm" value={groupBy} onValueChange={onGroupBy} options={GROUPS} />
        </div>
      </div>
      {!!rows?.length && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Panel title="Số đơn">
            <BarList bars={rows.map((row) => ({ key: row.source, label: sourceLabel(row.source), value: row.applications }))} />
          </Panel>
          <Panel title="Đã tuyển">
            <BarList bars={rows.map((row) => ({ key: row.source, label: sourceLabel(row.source), value: row.hired, note: percent(row.hireRate) }))} />
          </Panel>
        </div>
      )}
      <DataTable
        columns={groupBy === 'SOURCE' ? [...COLUMNS, ...COST_COLUMNS] : COLUMNS}
        query={{ ...report, data: rows }}
        rowKey={(row) => row.source}
        noun="nguồn"
        empty={{ title: 'Không có đơn nào trong khoảng này.', text: 'Hãy đổi bộ lọc để xem thêm.', icon: ChartNoAxesColumn }}
      />
      {groupBy === 'SOURCE' && <p className="text-xs text-muted-foreground">Chi phí không ghi nguồn chỉ nằm trong tổng ở trên.</p>}
    </section>
  )
}
