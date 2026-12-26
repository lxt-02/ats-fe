import { Mail } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { DateFilters, FilterBar, SelectFilter } from '@/components/ui/filter-bar'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import { Dialog } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { useEmailLogs, useEmailTemplates, useRetryEmail, type EmailLog } from '@/features/emails/api'
import { EmailBody } from '@/features/emails/email-body'
import { EmailStatusBadge } from '@/features/emails/email-status'
import { formatDateTime } from '@/lib/format'
import { humanize } from '@/lib/labels'
import { useUrlFilters } from '@/lib/use-url-filters'
import { toastError } from '@/lib/use-write'

const ERASED = 'Đã xóa dữ liệu cá nhân'
const STATUSES = ['PENDING', 'SENT', 'FAILED', 'SKIPPED'].map((value) => ({ value, label: humanize(value) }))

export function EmailLogPage() {
  const { values, set, clear, page, setPage } = useUrlFilters('type', 'status', 'recipient', 'from', 'to')
  const [recipient, setRecipient] = useState(values.recipient)
  const [opened, setOpened] = useState<EmailLog | null>(null)
  const templates = useEmailTemplates()
  const retry = useRetryEmail()
  return (
    <>
      <PageHeader title="Email đã gửi" description="Mọi email tự động và email đó đã tới máy chủ thư hay chưa." />
      <FilterBar onClear={clear}>
        <SelectFilter label="Loại" all="Mọi loại" value={values.type} onChange={(value) => set('type', value)} options={(templates.data ?? []).map((item) => ({ value: item.type, label: humanize(item.type) }))} />
        <SelectFilter label="Trạng thái" all="Mọi trạng thái" value={values.status} onChange={(value) => set('status', value)} options={STATUSES} />
        <Field label="Người nhận">
          {(control) => (
            <Input {...control} value={recipient} onChange={(event) => setRecipient(event.target.value)} onBlur={() => set('recipient', recipient.trim())} onKeyDown={(event) => event.key === 'Enter' && set('recipient', recipient.trim())} />
          )}
        </Field>
        <DateFilters from={values.from} to={values.to} onChange={set} />
      </FilterBar>
      <DataTable
        query={useEmailLogs({ ...values, page })}
        rowKey={(item) => item.id}
        noun="email"
        empty={{ title: 'Không tìm thấy email.', text: 'Hãy đổi bộ lọc để xem thêm.', icon: Mail }}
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
          { header: 'Loại', cell: (item) => humanize(item.type) },
          { header: 'Trạng thái', cell: (item) => <EmailStatusBadge status={item.status} /> },
          { header: 'Thời gian', cell: (item) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(item.sentAt ?? item.createdAt)}</span> },
          {
            header: 'Thao tác',
            right: true,
            cell: (item) =>
              item.status === 'FAILED' && (
                <Button size="sm" variant="outline" disabled={retry.isPending} onClick={() => retry.mutate(item.id, { onSuccess: () => toast.success('Đang gửi lại email.'), onError: toastError })}>
                  Gửi lại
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
          description={`${opened.recipient ? `Gửi tới ${opened.recipient}, ` : ''}đã thử ${opened.attempts} lần`}
          footer={
            <Button variant="outline" onClick={() => setOpened(null)}>
              Đóng
            </Button>
          }
        >
          {opened.lastError && <p className="rounded-md bg-red-50 p-3 text-sm break-words text-red-800">{opened.lastError}</p>}
          {opened.applicationId !== null && (
            <Link to={`/applications/${opened.applicationId}`} className="text-sm text-primary hover:underline">
              Mở đơn ứng tuyển
            </Link>
          )}
          {opened.body ? <EmailBody html={opened.body} /> : <p className="text-sm text-muted-foreground">{opened.subject ? 'Nội dung không được lưu vì có link riêng của người nhận.' : 'Người này đã yêu cầu xóa dữ liệu của họ.'}</p>}
        </Dialog>
      )}
    </>
  )
}
