import { RefreshCw, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import { PageHeader } from '@/components/ui/page-header'
import { SelectionBar } from '@/components/ui/selection-bar'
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
      <PageHeader title="Sự kiện lỗi" description="Các tin nhắn giữa các service đã lỗi ba lần. Hãy sửa nguyên nhân rồi gửi lại." />
      <SelectionBar count={selected.length} noun="sự kiện" hint="Tích chọn các sự kiện để xử lý lại." onClear={() => setSelected([])}>
        <Button
          size="sm"
          loading={replay.isPending}
          onClick={() =>
            replay.mutate(selected, {
              onSuccess: () => {
                toast.success(`Đang xử lý lại ${selected.length} sự kiện.`)
                setSelected([])
              },
              onError: toastError,
            })
          }
        >
          <RefreshCw /> Xử lý lại
        </Button>
      </SelectionBar>
      <DataTable
        query={useFailedEvents(page)}
        rowKey={(item) => item.id}
        noun="sự kiện"
        empty={{ title: 'Không có sự kiện lỗi.', text: 'Mọi sự kiện đã được xử lý.', icon: ShieldCheck }}
        onPage={setPage}
        selection={{ selected, onChange: setSelected, label: (item) => `${item.eventType} ${item.id}` }}
        columns={[
          {
            header: 'Sự kiện',
            cell: (item) => (
              <>
                <p className="font-medium">{item.eventType}</p>
                <p className="text-xs text-muted-foreground">{item.consumer}</p>
              </>
            ),
          },
          { header: 'Lỗi', cell: (item) => <span className="text-xs break-words">{item.lastError ?? '—'}</span> },
          { header: 'Số lần thử', right: true, cell: (item) => item.attempts },
          { header: 'Lỗi lúc', cell: (item) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(item.failedAt)}</span> },
          {
            header: 'Thao tác',
            right: true,
            cell: (item) => (
              <Button size="sm" variant="ghost" onClick={() => setDismissing(item)}>
                Bỏ qua
              </Button>
            ),
          },
        ]}
      />
      {dismissing && (
        <FormDialog
          title="Bỏ qua sự kiện này?"
          description="Sự kiện sẽ không được xử lý lại nữa."
          submitLabel="Bỏ qua"
          destructive
          disabled={!reason.trim()}
          pending={dismiss.isPending}
          error={dismiss.error}
          onClose={close}
          onSubmit={() => dismiss.mutate({ id: dismissing.id, reason: reason.trim() }, { onSuccess: close })}
        >
          <NoteField label="Lý do" required value={reason} onChange={setReason} />
        </FormDialog>
      )}
    </>
  )
}
