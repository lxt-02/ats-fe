import { RefreshCw, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import { PageHeader } from '@/components/ui/page-header'
import { FormDialog, NoteField } from '@/features/pipeline/form-dialog'
import { formatDateTime } from '@/lib/format'
import { useUrlFilters } from '@/lib/use-url-filters'
import { toastError } from '@/lib/use-write'
import { useDismissEvent, useFailedEvents, useReplayEvents, type FailedEvent } from './api'

/** UC-04.10 */
export function FailedEventsPage() {
  const { page, setPage } = useUrlFilters()
  const [selected, setSelected] = useState<number[]>([])
  const [dismissing, setDismissing] = useState<FailedEvent | null>(null)
  const [reason, setReason] = useState('')
  const replay = useReplayEvents()
  const dismiss = useDismissEvent()
  const close = () => {
    setDismissing(null)
    setReason('')
    dismiss.reset()
  }
  return (
    <>
      <PageHeader title="Failed events" description="Messages between the services that failed three times. Fix the cause, then send them again.">
        <Button
          disabled={selected.length === 0}
          loading={replay.isPending}
          onClick={() =>
            replay.mutate(selected, {
              onSuccess: () => {
                toast.success(`${selected.length} ${selected.length === 1 ? 'event is' : 'events are'} being processed again.`)
                setSelected([])
              },
              onError: toastError,
            })
          }
        >
          <RefreshCw /> Process again{selected.length > 0 && ` (${selected.length})`}
        </Button>
      </PageHeader>
      <DataTable
        query={useFailedEvents(page)}
        rowKey={(item) => item.id}
        noun="events"
        empty={{ title: 'No failed events.', text: 'Everything has been processed.', icon: ShieldCheck }}
        onPage={setPage}
        selection={{ selected, onChange: setSelected, label: (item) => `${item.eventType} ${item.id}` }}
        columns={[
          {
            header: 'Event',
            cell: (item) => (
              <>
                <p className="font-medium">{item.eventType}</p>
                <p className="text-xs text-muted-foreground">{item.consumer}</p>
              </>
            ),
          },
          { header: 'Error', cell: (item) => <span className="text-xs break-words">{item.lastError ?? '—'}</span> },
          { header: 'Attempts', right: true, cell: (item) => item.attempts },
          { header: 'Failed at', cell: (item) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(item.failedAt)}</span> },
          {
            header: 'Actions',
            right: true,
            cell: (item) => (
              <Button size="sm" variant="ghost" onClick={() => setDismissing(item)}>
                Dismiss
              </Button>
            ),
          },
        ]}
      />
      {dismissing && (
        <FormDialog
          title="Dismiss this event?"
          description="It will not be processed again."
          submitLabel="Dismiss"
          destructive
          disabled={!reason.trim()}
          pending={dismiss.isPending}
          error={dismiss.error}
          onClose={close}
          onSubmit={() => dismiss.mutate({ id: dismissing.id, reason: reason.trim() }, { onSuccess: close })}
        >
          <NoteField label="Reason" required value={reason} onChange={setReason} />
        </FormDialog>
      )}
    </>
  )
}
