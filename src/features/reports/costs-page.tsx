import { ArrowLeft, Banknote, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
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
  const { values, set } = useUrlFilters('from', 'to')
  const costs = useCosts(values)
  const [editing, setEditing] = useState<RecruitmentCost | 'new' | null>(null)
  const [deleting, setDeleting] = useState<RecruitmentCost | null>(null)
  const remove = useDeleteCost()
  const total = costs.data?.reduce((sum, item) => sum + item.amount, 0)
  return (
    <div className="grid grid-cols-1 gap-6">
      <Link to="/reports" className="flex items-center gap-1.5 justify-self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Reports
      </Link>
      <PageHeader title="Recruitment costs" description="Job ads, agency fees, events and referral bonuses. The reports use them for the cost per hire.">
        <Button onClick={() => setEditing('new')}>
          <Plus /> Add cost
        </Button>
      </PageHeader>
      <section aria-label="Filters" className="flex flex-wrap items-end gap-3">
        <Field label="From">{(control) => <Input {...control} type="date" value={values.from} onChange={(event) => set('from', event.target.value)} />}</Field>
        <Field label="To">{(control) => <Input {...control} type="date" value={values.to} onChange={(event) => set('to', event.target.value)} />}</Field>
        {total !== undefined && (
          <p className="ml-auto text-sm">
            Total: <span className="font-semibold tabular-nums">{vnd(total)}</span>
          </p>
        )}
      </section>
      <DataTable
        query={costs}
        rowKey={(item) => item.id}
        noun="costs"
        empty={{ title: 'No costs found.', text: 'Add what recruiting has cost to see the cost per hire.', icon: Banknote }}
        columns={[
          { header: 'Date', cell: (item) => <span className="tabular-nums">{formatDate(item.date)}</span> },
          {
            header: 'Job',
            cell: (item) => (
              <>
                <p className="font-medium">{item.jobId === null ? 'All jobs' : (item.jobTitle ?? `Job ${item.jobId}`)}</p>
                {item.description && <p className="text-xs text-muted-foreground">{item.description}</p>}
              </>
            ),
          },
          { header: 'Source', cell: (item) => sourceLabel(item.source) },
          { header: 'Amount', right: true, cell: (item) => vnd(item.amount) },
          {
            header: 'Actions',
            right: true,
            cell: (item) => (
              <>
                <Button size="sm" variant="ghost" aria-label={`Edit the cost of ${formatDate(item.date)}`} onClick={() => setEditing(item)}>
                  Edit
                </Button>
                <Button size="sm" variant="ghost" className="text-destructive" aria-label={`Delete the cost of ${formatDate(item.date)}`} onClick={() => setDeleting(item)}>
                  Delete
                </Button>
              </>
            ),
          },
        ]}
      />
      {editing && <CostDialog cost={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <FormDialog
          title="Delete this cost?"
          description={`${vnd(deleting.amount)} on ${formatDate(deleting.date)}. The reports no longer count it.`}
          submitLabel="Delete"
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
                toast.success('Cost deleted.')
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
  if (cost?.jobId && !jobOptions.some((item) => item.value === String(cost.jobId))) jobOptions.unshift({ value: String(cost.jobId), label: cost.jobTitle ?? `Job ${cost.jobId}` })
  const sources = [{ value: NONE, label: 'No single source' }, ...SOURCES]
  if (!sources.some((item) => item.value === source)) sources.push({ value: source, label: sourceLabel(source) })

  const value = Number(amount)
  return (
    <FormDialog
      title={cost ? 'Edit cost' : 'Add cost'}
      submitLabel="Save"
      disabled={!date || date > today || !(value > 0) || !jobId}
      pending={save.isPending}
      error={save.error}
      onClose={onClose}
      onSubmit={() =>
        save.mutate(
          { id: cost?.id, date, amount: value, source: source === NONE ? null : source, jobId: jobId === NONE ? null : Number(jobId), description: description.trim() || null },
          {
            onSuccess: () => {
              toast.success('Cost saved.')
              onClose()
            },
          },
        )
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" required error={date > today ? 'Choose today or an earlier day.' : undefined}>
          {(control) => <Input {...control} type="date" max={today} value={date} onChange={(event) => setDate(event.target.value)} />}
        </Field>
        <Field label="Amount (VND)" required hint={value > 0 ? vnd(value) : undefined}>
          {(control) => <Input {...control} type="number" min={1} max={9_999_999_999_999} value={amount} onChange={(event) => setAmount(event.target.value)} />}
        </Field>
      </div>
      <Field label="Job" required>
        {(control) => (
          <Combobox
            {...control}
            value={jobId}
            onValueChange={setJobId}
            options={isAdmin ? [{ value: NONE, label: 'All jobs' }, ...jobOptions] : jobOptions}
            placeholder="Choose a job"
            searchPlaceholder="Search jobs..."
            emptyText="No job found."
          />
        )}
      </Field>
      <Field label="Source">{(control) => <Select {...control} value={source} onValueChange={setSource} options={sources} />}</Field>
      <Field label="Description">{(control) => <Textarea {...control} maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} />}</Field>
    </FormDialog>
  )
}
