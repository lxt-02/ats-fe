import { ScrollText } from 'lucide-react'
import { useState } from 'react'
import { DateFilters, FilterBar, SelectFilter } from '@/components/ui/filter-bar'
import { Badge, type Tone } from '@/components/ui/badge'
import { Combobox } from '@/components/ui/combobox'
import { DataTable } from '@/components/ui/data-table'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { formatDateTime } from '@/lib/format'
import { fieldLabel, humanize } from '@/lib/labels'
import { useUrlFilters } from '@/lib/use-url-filters'
import { useAuditLog, usePeople, type AuditAction, type AuditEntry } from './api'

const ALL = 'all'
const TONES: Record<AuditAction, Tone> = { CREATE: 'good', UPDATE: 'info', DELETE: 'warning', ACCESS_DENIED: 'bad' }
const ACTIONS = Object.keys(TONES).map((value) => ({ value, label: humanize(value) }))
const RECORDS = [
  'APPLICATION', 'CANDIDATE', 'CV', 'DEPARTMENT', 'EMAIL_TEMPLATE', 'EVALUATION_NOTE', 'INTERVIEW', 'INTERVIEW_TEMPLATE', 'JOB', 'OFFER', 'OFFER_APPROVAL', 'OFFER_SETTINGS',
  'PIPELINE_STAGE', 'PRIVACY_REQUEST', 'PRIVACY_SETTINGS', 'RECRUITMENT_COST', 'REQUEST', 'SKILL', 'SLA_SETTINGS', 'SSO_CONFIGURATION', 'USER',
]
const RECORD_OPTIONS = RECORDS.map((value) => ({ value, label: humanize(value) }))
const SHOWN = 3
/** Settings are logged as one long text. */
const LONG = 160
const cut = (text: string) => (text.length > LONG ? `${text.slice(0, LONG)}…` : text)

export function AuditLogPage() {
  const { values, set, clear, page, setPage } = useUrlFilters('entityType', 'entityId', 'action', 'userId', 'from', 'to')
  const { data: people = [] } = usePeople()
  return (
    <>
      <PageHeader title="Nhật ký thay đổi" description="Ai đã thay đổi gì, lúc nào, và ai bị từ chối truy cập." />
      <FilterBar onClear={clear}>
        <SelectFilter label="Thao tác" all="Mọi thao tác" value={values.action} onChange={(value) => set('action', value)} options={ACTIONS} />
        <Field label="Người dùng">
{(control) => <Combobox {...control}
            placeholder="Mọi người dùng"
            searchPlaceholder="Tìm theo tên"
            emptyText="Không tìm thấy người dùng."
            value={values.userId || ALL}
            onValueChange={(value) => set('userId', value === ALL ? '' : value)}
            options={[{ value: ALL, label: 'Mọi người dùng' }, ...people.map((person) => ({ value: String(person.id), label: person.fullName }))]}
          />}
</Field>
        <SelectFilter label="Đối tượng" all="Mọi đối tượng" value={values.entityType} onChange={(value) => set('entityType', value)} options={RECORD_OPTIONS} />
        <NumberFilter key={values.entityId} label="Mã số" value={values.entityId} onChange={(value) => set('entityId', value)} />
        <DateFilters from={values.from} to={values.to} onChange={set} />
      </FilterBar>
      <DataTable
        query={useAuditLog({ ...values, page })}
        rowKey={(item) => item.id}
        noun="dòng"
        empty={{ title: 'Không có dòng nào.', text: 'Hãy đổi bộ lọc để xem thêm.', icon: ScrollText }}
        onPage={setPage}
        columns={[
          { header: 'Thời gian', cell: (item) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(item.occurredAt)}</span> },
          {
            header: 'Người dùng',
            cell: (item) => (
              <>
                <p>{item.userName ?? (item.userId === null ? 'Hệ thống' : `Người dùng ${item.userId}`)}</p>
                {item.ipAddress && <p className="text-xs text-muted-foreground">{item.ipAddress}</p>}
              </>
            ),
          },
          { header: 'Thao tác', cell: (item) => <Badge tone={TONES[item.action]}>{humanize(item.action)}</Badge> },
          {
            header: 'Đối tượng',
            cell: (item) => (
              <>
                {humanize(item.entityType)}
                {item.entityId !== null && ` ${item.entityId}`}
              </>
            ),
          },
          { header: 'Thay đổi', cell: (item) => <Changes changes={item.changes} /> },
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
    <Field label={label}>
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
          {all ? 'Thu gọn' : 'Xem hết'}
        </button>
      )}
    </div>
  )
}

const isEmpty = (value: unknown) => value === null || value === undefined || value === ''
const CODE = /^[A-Z][A-Z_]+$/
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}.*Z$/
function show(value: unknown): string {
  if (isEmpty(value)) return 'trống'
  if (typeof value === 'boolean') return value ? 'có' : 'không'
  if (typeof value === 'object') return JSON.stringify(value)
  const text = String(value)
  if (text === '(hidden)') return '(đã ẩn)'
  if (CODE.test(text)) return humanize(text)
  return INSTANT.test(text) ? formatDateTime(text) : text
}
