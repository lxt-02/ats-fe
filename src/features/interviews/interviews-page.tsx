import { CalendarDays, Send } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTable, type Column } from '@/components/ui/data-table'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { JobFilter } from '@/features/jobs/job-filter'
import { FormDialog } from '@/features/pipeline/form-dialog'
import { formatDateTime, humanize } from '@/lib/format'
import { useSessionUser } from '@/lib/session'
import { useUrlFilters } from '@/lib/use-url-filters'
import { batchSummary, ROUNDS, useInterviewList, useSendInterviewResults, type InterviewItem } from './api'
import { InterviewTabs } from './interview-tabs'

const ALL = 'all'
const choices = (all: string, values: Record<string, string>) => [{ value: ALL, label: all }, ...Object.entries(values).map(([value, label]) => ({ value, label }))]
const ROUND_FILTER = choices('All rounds', ROUNDS)
const STATUS_FILTER = choices('Any status', { SCHEDULED: 'Scheduled', COMPLETED: 'Completed', CANCELLED: 'Cancelled' })
const RESULT_FILTER = choices('Any result', { PASS: 'Pass', FAIL: 'Fail' })
const SORT = [
  { value: 'scheduledAt,desc', label: 'Latest first' },
  { value: 'scheduledAt,asc', label: 'Earliest first' },
  { value: 'score,desc', label: 'Highest score' },
]

const COLUMNS: Column<InterviewItem>[] = [
  {
    header: 'Candidate',
    cell: (item) => (
      <>
        <Link to={`/applications/${item.applicationId}`} className="font-medium hover:text-primary hover:underline">
          {item.candidateName ?? 'Unnamed candidate'}
        </Link>
        <p className="text-xs text-muted-foreground">{item.jobTitle}</p>
      </>
    ),
  },
  { header: 'Round', cell: (item) => ROUNDS[item.round] },
  { header: 'Time (GMT+7)', cell: (item) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(item.scheduledAt)}</span> },
  { header: 'Interviewer', cell: (item) => item.interviewer.name },
  { header: 'Status', cell: (item) => <Badge tone={item.status === 'SCHEDULED' ? 'info' : 'neutral'}>{humanize(item.status)}</Badge> },
  { header: 'Result', cell: ({ notes }) => (notes?.result ? <Badge tone={notes.result === 'PASS' ? 'good' : 'bad'}>{humanize(notes.result)}</Badge> : '—') },
  { header: 'Score', right: true, cell: ({ notes }) => notes?.score ?? '—' },
]

/** UC-02.13 View interviewed candidates and UC-02.14 Send interview results */
export function InterviewsPage() {
  const canSend = useSessionUser()?.role !== 'HIRING_MANAGER'
  const { values, set, page, setPage } = useUrlFilters('jobId', 'round', 'status', 'result', 'from', 'to', 'sort')
  const interviews = useInterviewList({ ...values, sort: values.sort || SORT[0].value, page })
  const [selected, setSelected] = useState<number[]>([])
  const [confirming, setConfirming] = useState(false)
  const send = useSendInterviewResults()
  const filter = (name: 'round' | 'status' | 'result', label: string, options: typeof ROUND_FILTER) => (
    <div className="w-40">
      <Select aria-label={label} value={values[name] || ALL} onValueChange={(value) => set(name, value === ALL ? '' : value)} options={options} />
    </div>
  )

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Interviews" description="Scheduled interviews and their results">
        {canSend && (
          <Button disabled={selected.length === 0} onClick={() => setConfirming(true)}>
            <Send /> Send results{selected.length > 0 && ` (${selected.length})`}
          </Button>
        )}
      </PageHeader>
      <InterviewTabs />
      <section aria-label="Filters" className="flex flex-wrap items-end gap-3">
        <JobFilter value={values.jobId} onChange={(value) => set('jobId', value)} allLabel="All jobs" />
        {filter('round', 'Round', ROUND_FILTER)}
        {filter('status', 'Status', STATUS_FILTER)}
        {filter('result', 'Result', RESULT_FILTER)}
        <Field label="From">{(control) => <Input {...control} type="date" value={values.from} onChange={(event) => set('from', event.target.value)} />}</Field>
        <Field label="To">{(control) => <Input {...control} type="date" value={values.to} onChange={(event) => set('to', event.target.value)} />}</Field>
        <div className="w-40">
          <Select aria-label="Sort" value={values.sort || SORT[0].value} onValueChange={(value) => set('sort', value)} options={SORT} />
        </div>
      </section>
      {canSend && <p className="text-sm text-muted-foreground">Select completed technical interviews to email candidates their result.</p>}
      <DataTable
        columns={COLUMNS}
        query={interviews}
        rowKey={(item) => item.id}
        noun="interviews"
        empty={{ title: 'No interviews found.', text: 'Schedule interviews from the pipeline, or change the filters.', icon: CalendarDays }}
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
          title={`Send the result to ${selected.length} ${selected.length === 1 ? 'candidate' : 'candidates'}?`}
          description="Each candidate gets the Pass or Fail email of the current email templates."
          submitLabel="Send results"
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
