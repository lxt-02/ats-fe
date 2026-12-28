import { ScrollText } from 'lucide-react'
import { useState } from 'react'
import { Badge, type Tone } from '@/components/ui/badge'
import { Combobox } from '@/components/ui/combobox'
import { DataTable } from '@/components/ui/data-table'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { formatDateTime, humanize } from '@/lib/format'
import { useUrlFilters } from '@/lib/use-url-filters'
import { useAuditLog, usePeople, type AuditAction, type AuditEntry } from './api'

const ALL = 'all'
const TONES: Record<AuditAction, Tone> = { CREATE: 'good', UPDATE: 'info', DELETE: 'warning', ACCESS_DENIED: 'bad' }
const ACTIONS = [{ value: ALL, label: 'Any action' }, ...Object.keys(TONES).map((value) => ({ value, label: humanize(value) }))]
const RECORDS = [
  'APPLICATION', 'CANDIDATE', 'CV', 'DEPARTMENT', 'EMAIL_TEMPLATE', 'EVALUATION_NOTE', 'INTERVIEW', 'INTERVIEW_TEMPLATE', 'JOB', 'OFFER', 'OFFER_APPROVAL', 'OFFER_SETTINGS',
  'PIPELINE_STAGE', 'PRIVACY_REQUEST', 'PRIVACY_SETTINGS', 'RECRUITMENT_COST', 'REQUEST', 'SKILL', 'SLA_SETTINGS', 'SSO_CONFIGURATION', 'USER',
]
const ACRONYMS: Record<string, string> = { CV: 'CV', SLA_SETTINGS: 'SLA settings', SSO_CONFIGURATION: 'SSO configuration' }
const recordLabel = (type: string) => ACRONYMS[type] ?? humanize(type)
const RECORD_OPTIONS = [{ value: ALL, label: 'Any record' }, ...RECORDS.map((value) => ({ value, label: recordLabel(value) }))]
const SHOWN = 3
/** Settings are logged as one long text. */
const LONG = 160
const cut = (text: string) => (text.length > LONG ? `${text.slice(0, LONG)}…` : text)

export function AuditLogPage() {
  const { values, set, page, setPage } = useUrlFilters('entityType', 'entityId', 'action', 'userId', 'from', 'to')
  const { data: people = [] } = usePeople()
  return (
    <>
      <PageHeader title="Audit log" description="Who changed what and when, and who was refused access." />
      <section aria-label="Filters" className="flex flex-wrap items-end gap-3">
        <div className="w-36">
          <Select aria-label="Action" value={values.action || ALL} onValueChange={(value) => set('action', value === ALL ? '' : value)} options={ACTIONS} />
        </div>
        <div className="w-44">
          <Combobox
            aria-label="User"
            placeholder="Any user"
            searchPlaceholder="Search by name"
            emptyText="No user found."
            value={values.userId || ALL}
            onValueChange={(value) => set('userId', value === ALL ? '' : value)}
            options={[{ value: ALL, label: 'Any user' }, ...people.map((person) => ({ value: String(person.id), label: person.fullName }))]}
          />
        </div>
        <div className="w-44">
          <Select aria-label="Record" value={values.entityType || ALL} onValueChange={(value) => set('entityType', value === ALL ? '' : value)} options={RECORD_OPTIONS} />
        </div>
        <NumberFilter key={values.entityId} label="Record number" value={values.entityId} onChange={(value) => set('entityId', value)} />
        <Field label="From">{(control) => <Input {...control} type="date" value={values.from} onChange={(event) => set('from', event.target.value)} />}</Field>
        <Field label="To">{(control) => <Input {...control} type="date" value={values.to} onChange={(event) => set('to', event.target.value)} />}</Field>
      </section>
      <DataTable
        query={useAuditLog({ ...values, page })}
        rowKey={(item) => item.id}
        noun="entries"
        empty={{ title: 'No entries found.', text: 'Change the filters to see more.', icon: ScrollText }}
        onPage={setPage}
        columns={[
          { header: 'Time (GMT+7)', cell: (item) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(item.occurredAt)}</span> },
          {
            header: 'User',
            cell: (item) => (
              <>
                <p>{item.userName ?? (item.userId === null ? 'System' : `User ${item.userId}`)}</p>
                {item.ipAddress && <p className="text-xs text-muted-foreground">{item.ipAddress}</p>}
              </>
            ),
          },
          { header: 'Action', cell: (item) => <Badge tone={TONES[item.action]}>{humanize(item.action)}</Badge> },
          {
            header: 'Record',
            cell: (item) => (
              <>
                {recordLabel(item.entityType)}
                {item.entityId !== null && ` ${item.entityId}`}
              </>
            ),
          },
          { header: 'Changes', cell: (item) => <Changes changes={item.changes} /> },
        ]}
      />
    </>
  )
}

/** Searches when the user leaves the field or presses Enter. */
function NumberFilter({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(value)
  const apply = () => text.trim() !== value && onChange(text.trim())
  return (
    <Field label={label} className="w-28">
      {(control) => <Input {...control} type="number" min={1} value={text} onChange={(event) => setText(event.target.value)} onBlur={apply} onKeyDown={(event) => event.key === 'Enter' && apply()} />}
    </Field>
  )
}

function Changes({ changes }: { changes: AuditEntry['changes'] }) {
  const [all, setAll] = useState(false)
  if (changes.length === 0) return <span className="text-muted-foreground">—</span>
  const shorten = all ? (text: string) => text : cut
  const longer = changes.length > SHOWN || changes.some((item) => show(item.oldValue).length > LONG || show(item.newValue).length > LONG)
  return (
    <div className="grid justify-items-start gap-1">
      <ul className="grid gap-1">
        {(all ? changes : changes.slice(0, SHOWN)).map(({ field, oldValue, newValue }) => (
          <li key={field} className="max-w-md wrap-anywhere">
            <span className="text-muted-foreground">{fieldLabel(field)}: </span>
            {isEmpty(oldValue) ? shorten(show(newValue)) : `${shorten(show(oldValue))} → ${shorten(show(newValue))}`}
          </li>
        ))}
      </ul>
      {longer && (
        <button type="button" className="text-xs text-primary hover:underline" onClick={() => setAll(!all)}>
          {all ? 'Show less' : 'Show all'}
        </button>
      )}
    </div>
  )
}

const isEmpty = (value: unknown) => value === null || value === undefined || value === ''
const show = (value: unknown) => (isEmpty(value) ? 'empty' : typeof value === 'object' ? JSON.stringify(value) : String(value))
/** "defaultValidityDays" -> "Default validity days" */
const fieldLabel = (field: string) => humanize(field.replace(/([a-z\d])([A-Z])/g, '$1_$2'))
