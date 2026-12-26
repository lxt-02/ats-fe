import { Banknote, ChartNoAxesColumn, Download, Printer } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { DataTable, type Column } from '@/components/ui/data-table'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/state'
import { useDepartments } from '@/features/directory/api'
import { JobFilter } from '@/features/jobs/job-filter'
import { formatMoney, humanize } from '@/lib/format'
import { saveFile } from '@/lib/save-file'
import { useSessionUser } from '@/lib/session'
import { sourceLabel } from '@/lib/sources'
import { useUrlFilters } from '@/lib/use-url-filters'
import { cn } from '@/lib/utils'
import { usePipelineReport, useSourceReport, type GroupBy, type PipelineReport, type ReportFilter, type SourceRow } from './api'
import { BarList } from './bar-list'

const ALL = 'all'
const GROUPS = [
  { value: 'SOURCE', label: 'By source' },
  { value: 'MEDIUM', label: 'By medium' },
  { value: 'CAMPAIGN', label: 'By campaign' },
]
const money = (amount: number | null | undefined) => (amount == null ? '—' : formatMoney(amount, 'VND'))
const percent = (rate: number | null) => (rate === null ? '—' : `${rate}%`)

/** UC-03.5 Recruitment reports and UC-03.6 Sourcing metrics */
export function ReportsPage() {
  const { values, set } = useUrlFilters('jobId', 'departmentId', 'from', 'to', 'groupBy')
  const { groupBy, ...filter } = values
  const canEnterCosts = useSessionUser()?.role !== 'HIRING_MANAGER'
  const departments = useDepartments()
  const report = usePipelineReport(filter)
  const exportAs = (format: 'XLSX' | 'CSV' | 'PDF') => {
    const query = new URLSearchParams(Object.entries({ ...filter, format }).filter(([, value]) => value))
    saveFile(`/reports/export?${query}`, `recruitment-report.${format.toLowerCase()}`)
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Reports" description="Every application of the chosen jobs and dates, counted for each stage it reached">
        <div className="flex flex-wrap gap-2 print:hidden">
          {canEnterCosts && (
            <Button asChild variant="outline">
              <Link to="/reports/costs">
                <Banknote /> Costs
              </Link>
            </Button>
          )}
          <Button variant="outline" onClick={() => window.print()}>
            <Printer /> Print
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
      <section aria-label="Filters" className="flex flex-wrap items-end gap-3">
        <JobFilter value={values.jobId} onChange={(value) => set('jobId', value)} allLabel="All jobs" />
        <div className="w-52">
          <Select
            aria-label="Department"
            value={values.departmentId || ALL}
            onValueChange={(value) => set('departmentId', value === ALL ? '' : value)}
            options={[{ value: ALL, label: 'All departments' }, ...(departments.data ?? []).map((item) => ({ value: String(item.id), label: item.name }))]}
          />
        </div>
        <Field label="Applied from">{(control) => <Input {...control} type="date" value={values.from} onChange={(event) => set('from', event.target.value)} />}</Field>
        <Field label="Applied to">{(control) => <Input {...control} type="date" value={values.to} onChange={(event) => set('to', event.target.value)} />}</Field>
      </section>
      {report.data && !report.error ? (
        <div className={cn('grid grid-cols-1 gap-6 transition-opacity', report.isPlaceholderData && 'opacity-60')}>
          <Pipeline report={report.data} />
        </div>
      ) : report.error ? (
        <ErrorState title="The report could not be loaded" error={report.error} onRetry={report.refetch} />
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
        <Figure label="Applications">{totalApplications}</Figure>
        <Figure label="Hired">{outcomes.HIRED ?? 0}</Figure>
        <Figure label="In progress">{outcomes.IN_PROGRESS ?? 0}</Figure>
        <Figure label="Average days to hire">{averageDaysToHire === null ? '—' : averageDaysToHire.toFixed(1)}</Figure>
        <Figure label="Recruitment costs">{money(totalCost)}</Figure>
        <Figure label="Cost per hire">{money(costPerHire)}</Figure>
      </dl>
      <Panel title="Applications that reached each stage">
        <BarList bars={funnel.map((item) => ({ key: item.stage, label: item.label, value: item.count, note: percent(item.percentOfApplications) }))} />
      </Panel>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Panel title="Conversion between stages">
          <table className="text-sm">
            <tbody className="divide-y">
              {conversions.map((item) => (
                <tr key={item.key}>
                  <th scope="row" className="py-2 text-left font-normal">
                    {item.label}
                  </th>
                  <td className="py-2 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                    {item.to} of {item.from}
                  </td>
                  <td className="w-20 py-2 text-right font-medium tabular-nums">{percent(item.rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <div className="grid grid-cols-1 gap-6">
          <Panel title="Where applications are now">
            <BarList bars={Object.entries(outcomes).map(([key, value]) => ({ key, label: humanize(key), value }))} />
          </Panel>
          <Panel title="Approved candidates by team">
            {teamAssignments.length > 0 ? (
              <BarList bars={teamAssignments.map((item) => ({ key: String(item.departmentId), label: item.name ?? 'Unknown team', value: item.candidates }))} />
            ) : (
              <p className="text-sm text-muted-foreground">No candidate has been assigned to a team yet.</p>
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
  { header: 'Source', cell: (row) => <span className="font-medium">{sourceLabel(row.source)}</span> },
  number('Applications', (row) => row.applications),
  number('CV passed', (row) => row.cvPassed),
  number('Interviewed', (row) => row.interviewed),
  number('Offered', (row) => row.offered),
  number('Hired', (row) => row.hired),
  number('CV pass rate', (row) => percent(row.cvPassRate)),
  number('Hire rate', (row) => percent(row.hireRate)),
]
const COST_COLUMNS = [number('Cost', (row) => money(row.cost)), number('Cost per hire', (row) => money(row.costPerHire))]

function Sources({ filter, groupBy, onGroupBy }: { filter: ReportFilter; groupBy: GroupBy; onGroupBy: (value: string) => void }) {
  const report = useSourceReport(filter, groupBy)
  const rows = report.data?.rows
  return (
    <section className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Where candidates come from</h2>
        <div className="w-44">
          <Select aria-label="Group" value={groupBy} onValueChange={onGroupBy} options={GROUPS} />
        </div>
      </div>
      {!!rows?.length && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Panel title="Applications">
            <BarList bars={rows.map((row) => ({ key: row.source, label: sourceLabel(row.source), value: row.applications }))} />
          </Panel>
          <Panel title="Hired">
            <BarList bars={rows.map((row) => ({ key: row.source, label: sourceLabel(row.source), value: row.hired, note: percent(row.hireRate) }))} />
          </Panel>
        </div>
      )}
      <DataTable
        columns={groupBy === 'SOURCE' ? [...COLUMNS, ...COST_COLUMNS] : COLUMNS}
        query={{ ...report, data: rows }}
        rowKey={(row) => row.source}
        noun="sources"
        empty={{ title: 'No applications in this period.', text: 'Change the filters to see more.', icon: ChartNoAxesColumn }}
      />
      {groupBy === 'SOURCE' && <p className="text-xs text-muted-foreground">Costs without a source are only part of the total above.</p>}
    </section>
  )
}
