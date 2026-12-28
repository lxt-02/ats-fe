import { ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { RichTextEditor } from '@/components/rich-text'
import { Badge, type Tone } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CheckboxField } from '@/components/ui/checkbox-field'
import { DataTable } from '@/components/ui/data-table'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Loaded } from '@/components/ui/loaded'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { FormDialog, NoteField } from '@/features/pipeline/form-dialog'
import {
  useHandleRequest,
  usePrivacyNotices,
  usePrivacyRequests,
  usePrivacySettings,
  usePublishNotice,
  useSavePrivacySettings,
  type PrivacyRequest,
  type PrivacySettings,
} from '@/features/privacy/api'
import { formatDate, formatDateTime, humanize } from '@/lib/format'
import { useUrlFilters } from '@/lib/use-url-filters'
import { toastError } from '@/lib/use-write'

/** UC-04.9 */
export function PrivacyPage() {
  return (
    <>
      <PageHeader title="Personal data" description="Requests of candidates about their data, how long data is kept, and the privacy notice of the application form." />
      <Requests />
      <Panel title="How long data is kept">
        <Loaded query={usePrivacySettings()} noun="settings">
          {(settings) => <RetentionForm settings={settings} />}
        </Loaded>
      </Panel>
      <Notices />
    </>
  )
}

const TONE: Record<PrivacyRequest['status'], Tone> = { IN_PROGRESS: 'info', WAITING_FOR_ADMIN: 'warning', COMPLETED: 'good', CLOSED: 'neutral', REFUSED: 'neutral' }

function Requests() {
  const { values, set, page, setPage } = useUrlFilters('all')
  const all = values.all === 'true'
  const handle = useHandleRequest()
  const [refusing, setRefusing] = useState<PrivacyRequest | null>(null)
  const [reason, setReason] = useState('')
  const act = (id: number, action: 'retry' | 'close') => handle.mutate({ id, action }, { onSuccess: () => toast.success('Request updated.'), onError: toastError })
  const close = () => {
    setRefusing(null)
    setReason('')
    handle.reset()
  }
  return (
    <>
      <CheckboxField label="Show finished requests too" checked={all} onCheckedChange={(checked) => set('all', checked ? 'true' : '')} />
      <DataTable
        query={usePrivacyRequests(all, page)}
        rowKey={(item) => item.id}
        noun="requests"
        empty={{ title: 'No open requests.', text: 'Requests that need more than the automatic steps appear here.', icon: ShieldCheck }}
        onPage={setPage}
        columns={[
          {
            header: 'Request',
            cell: (item) => (
              <>
                <p className="font-medium">{humanize(item.type)}</p>
                <p className="text-xs text-muted-foreground">{item.email ?? 'Address removed'}</p>
              </>
            ),
          },
          {
            header: 'Status',
            cell: (item) => (
              <>
                <Badge tone={TONE[item.status]}>{humanize(item.status)}</Badge>
                {item.refusalReason && <p className="mt-1 text-xs">{item.refusalReason}</p>}
              </>
            ),
          },
          {
            header: 'Services',
            cell: (item) =>
              Object.entries(item.services).map(([service, state]) => (
                <p key={service} className="text-xs">
                  {humanize(service)}: {humanize(state)}
                </p>
              )),
          },
          { header: 'Received', cell: (item) => formatDate(item.createdAt) },
          { header: 'Due', cell: (item) => formatDate(item.finishedAt ? null : item.dueAt) },
          {
            header: 'Actions',
            right: true,
            cell: (item) =>
              !item.finishedAt && (
                <div className="flex justify-end">
                  {Object.values(item.services).includes('PENDING') && (
                    <Button size="sm" variant="ghost" disabled={handle.isPending} onClick={() => act(item.id, 'retry')}>
                      Try again
                    </Button>
                  )}
                  {item.status === 'WAITING_FOR_ADMIN' && (
                    <>
                      <Button size="sm" variant="ghost" disabled={handle.isPending} onClick={() => act(item.id, 'close')}>
                        Close
                      </Button>
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setRefusing(item)}>
                        Refuse
                      </Button>
                    </>
                  )}
                </div>
              ),
          },
        ]}
      />
      {refusing && (
        <FormDialog
          title="Refuse this request?"
          description="The candidate is told the reason by email."
          submitLabel="Refuse"
          destructive
          disabled={!reason.trim()}
          pending={handle.isPending}
          error={handle.error}
          onClose={close}
          onSubmit={() => handle.mutate({ id: refusing.id, action: 'refuse', reason: reason.trim() }, { onSuccess: close })}
        >
          <NoteField label="Reason" required value={reason} onChange={setReason} />
        </FormDialog>
      )}
    </>
  )
}

function RetentionForm({ settings }: { settings: PrivacySettings }) {
  const [values, setValues] = useState(settings)
  const save = useSavePrivacySettings()
  const field = (name: keyof PrivacySettings, label: string, max: number, note = '') => (
    <Field label={label} required hint={`1 to ${max}${note}`}>
      {(control) => <Input {...control} type="number" required min={1} max={max} value={values[name] || ''} onChange={(event) => setValues({ ...values, [name]: event.target.valueAsNumber || 0 })} />}
    </Field>
  )
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate(values, { onSuccess: () => toast.success('Settings saved.'), onError: toastError })
      }}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        {field('daysWithoutConsent', 'Without consent (days)', 365, ', after the last application closes')}
        {field('talentPoolMonths', 'With talent pool consent (months)', 12)}
        {field('requestDueDays', 'Time to answer a request (days)', 90)}
      </div>
      <Button type="submit" className="justify-self-start" loading={save.isPending}>
        Save
      </Button>
    </form>
  )
}

function Notices() {
  const notices = usePrivacyNotices()
  const [publishing, setPublishing] = useState(false)
  return (
    <Panel title="Privacy notice">
      <Loaded query={notices} noun="privacy notices">
        {(items) => (
          <ul className="grid gap-2 text-sm">
            {items.map((notice) => (
              <li key={notice.version}>
                <span className="font-medium">Version {notice.version}</span> <span className="text-muted-foreground">published {formatDateTime(notice.publishedAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
      <Button variant="outline" className="justify-self-start" disabled={!notices.data} onClick={() => setPublishing(true)}>
        Publish a new version
      </Button>
      {publishing && <NoticeDialog content={notices.data?.[0]?.content ?? ''} onClose={() => setPublishing(false)} />}
    </Panel>
  )
}

function NoticeDialog({ content: current, onClose }: { content: string; onClose: () => void }) {
  const [version, setVersion] = useState('')
  const [content, setContent] = useState(current)
  const publish = usePublishNotice()
  return (
    <FormDialog
      title="Publish a new privacy notice"
      description="New applicants agree to this version. Earlier versions are kept and cannot be changed."
      submitLabel="Publish"
      disabled={!version.trim() || !content}
      pending={publish.isPending}
      error={publish.error}
      onClose={onClose}
      onSubmit={() =>
        publish.mutate(
          { version: version.trim(), content },
          {
            onSuccess: () => {
              toast.success('Privacy notice published.')
              onClose()
            },
          },
        )
      }
    >
      <Field label="Version" required>
        {(control) => <Input {...control} maxLength={20} value={version} onChange={(event) => setVersion(event.target.value)} />}
      </Field>
      <Field label="Text" required>
        {(control) => <RichTextEditor {...control} value={content} onChange={setContent} />}
      </Field>
    </FormDialog>
  )
}
