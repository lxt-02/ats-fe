import { Mail } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import { Dialog } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { useEmailLogs, useEmailTemplates, useRetryEmail, type EmailLog } from '@/features/emails/api'
import { EmailBody } from '@/features/emails/email-body'
import { EmailStatusBadge } from '@/features/emails/email-status'
import { formatDateTime, humanize } from '@/lib/format'
import { useUrlFilters } from '@/lib/use-url-filters'
import { toastError } from '@/lib/use-write'

const ALL = 'all'
const ERASED = 'Personal data removed'
const STATUSES = [{ value: ALL, label: 'Any status' }, ...['PENDING', 'SENT', 'FAILED', 'SKIPPED'].map((value) => ({ value, label: humanize(value) }))]

export function EmailLogPage() {
  const { values, set, page, setPage } = useUrlFilters('type', 'status', 'recipient', 'from', 'to')
  const [recipient, setRecipient] = useState(values.recipient)
  const [opened, setOpened] = useState<EmailLog | null>(null)
  const templates = useEmailTemplates()
  const retry = useRetryEmail()
  return (
    <>
      <PageHeader title="Sent emails" description="Every automatic email and whether it arrived at the mail server." />
      <section aria-label="Filters" className="flex flex-wrap items-end gap-3">
        <div className="w-56">
          <Select
            aria-label="Type"
            value={values.type || ALL}
            onValueChange={(value) => set('type', value === ALL ? '' : value)}
            options={[{ value: ALL, label: 'All types' }, ...(templates.data ?? []).map((item) => ({ value: item.type, label: humanize(item.type) }))]}
          />
        </div>
        <div className="w-36">
          <Select aria-label="Status" value={values.status || ALL} onValueChange={(value) => set('status', value === ALL ? '' : value)} options={STATUSES} />
        </div>
        <Field label="Recipient">
          {(control) => (
            <Input {...control} value={recipient} onChange={(event) => setRecipient(event.target.value)} onBlur={() => set('recipient', recipient.trim())} onKeyDown={(event) => event.key === 'Enter' && set('recipient', recipient.trim())} />
          )}
        </Field>
        <Field label="From">{(control) => <Input {...control} type="date" value={values.from} onChange={(event) => set('from', event.target.value)} />}</Field>
        <Field label="To">{(control) => <Input {...control} type="date" value={values.to} onChange={(event) => set('to', event.target.value)} />}</Field>
      </section>
      <DataTable
        query={useEmailLogs({ ...values, page })}
        rowKey={(item) => item.id}
        noun="emails"
        empty={{ title: 'No emails found.', text: 'Change the filters to see more.', icon: Mail }}
        onPage={setPage}
        columns={[
          {
            header: 'Email',
            cell: (item) => (
              <>
                <button type="button" className="text-left font-medium hover:text-primary hover:underline" onClick={() => setOpened(item)}>
                  {item.subject || ERASED}
                </button>
                <p className="text-xs text-muted-foreground">{item.recipient}</p>
              </>
            ),
          },
          { header: 'Type', cell: (item) => humanize(item.type) },
          { header: 'Status', cell: (item) => <EmailStatusBadge status={item.status} /> },
          { header: 'Time (GMT+7)', cell: (item) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(item.sentAt ?? item.createdAt)}</span> },
          {
            header: 'Actions',
            right: true,
            cell: (item) =>
              item.status === 'FAILED' && (
                <Button size="sm" variant="outline" disabled={retry.isPending} onClick={() => retry.mutate(item.id, { onSuccess: () => toast.success('The email is being sent again.'), onError: toastError })}>
                  Send again
                </Button>
              ),
          },
        ]}
      />
      {opened && (
        <Dialog
          open
          onOpenChange={(open) => !open && setOpened(null)}
          title={opened.subject || ERASED}
          description={`${opened.recipient ? `To ${opened.recipient}, ` : ''}${opened.attempts} ${opened.attempts === 1 ? 'attempt' : 'attempts'}`}
          footer={
            <Button variant="outline" onClick={() => setOpened(null)}>
              Close
            </Button>
          }
        >
          {opened.lastError && <p className="rounded-md bg-red-50 p-3 text-sm break-words text-red-800">{opened.lastError}</p>}
          {opened.applicationId !== null && (
            <Link to={`/applications/${opened.applicationId}`} className="text-sm text-primary hover:underline">
              Open application
            </Link>
          )}
          {opened.body ? <EmailBody html={opened.body} /> : <p className="text-sm text-muted-foreground">{opened.subject ? 'The text is not kept, because it had a personal link.' : 'The person asked for the removal of their data.'}</p>}
        </Dialog>
      )}
    </>
  )
}
