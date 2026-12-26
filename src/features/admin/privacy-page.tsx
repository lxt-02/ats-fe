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
import { formatDate, formatDateTime } from '@/lib/format'
import { humanize } from '@/lib/labels'
import { useUrlFilters } from '@/lib/use-url-filters'
import { toastError } from '@/lib/use-write'

/** UC-04.9 */
export function PrivacyPage() {
  return (
    <>
      <PageHeader title="Dữ liệu cá nhân" description="Yêu cầu của ứng viên về dữ liệu của họ, thời gian lưu dữ liệu và thông báo quyền riêng tư trong đơn ứng tuyển." />
      <Requests />
      <Panel title="Thời gian lưu dữ liệu">
        <Loaded query={usePrivacySettings()} noun="cài đặt">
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
  const act = (id: number, action: 'retry' | 'close') => handle.mutate({ id, action }, { onSuccess: () => toast.success('Đã cập nhật yêu cầu.'), onError: toastError })
  const close = () => {
    setRefusing(null)
    setReason('')
    handle.reset()
  }
  return (
    <>
      <CheckboxField label="Hiện cả yêu cầu đã xong" checked={all} onCheckedChange={(checked) => set('all', checked ? 'true' : '')} />
      <DataTable
        query={usePrivacyRequests(all, page)}
        rowKey={(item) => item.id}
        noun="yêu cầu"
        empty={{ title: 'Không có yêu cầu nào đang mở.', text: 'Các yêu cầu cần người xử lý thêm sẽ hiện ở đây.', icon: ShieldCheck }}
        onPage={setPage}
        columns={[
          {
            header: 'Yêu cầu',
            cell: (item) => (
              <>
                <p className="font-medium">{humanize(item.type)}</p>
                <p className="text-xs text-muted-foreground">{item.email ?? 'Đã xóa địa chỉ'}</p>
              </>
            ),
          },
          {
            header: 'Trạng thái',
            cell: (item) => (
              <>
                <Badge tone={TONE[item.status]}>{humanize(item.status)}</Badge>
                {item.refusalReason && <p className="mt-1 text-xs">{item.refusalReason}</p>}
              </>
            ),
          },
          {
            header: 'Các service',
            cell: (item) =>
              Object.entries(item.services).map(([service, state]) => (
                <p key={service} className="text-xs">
                  {humanize(service)}: {humanize(state)}
                </p>
              )),
          },
          { header: 'Ngày nhận', cell: (item) => formatDate(item.createdAt) },
          { header: 'Hạn xử lý', cell: (item) => formatDate(item.finishedAt ? null : item.dueAt) },
          {
            header: 'Thao tác',
            right: true,
            cell: (item) =>
              !item.finishedAt && (
                <div className="flex justify-end">
                  {Object.values(item.services).includes('PENDING') && (
                    <Button size="sm" variant="ghost" disabled={handle.isPending} onClick={() => act(item.id, 'retry')}>
                      Thử lại
                    </Button>
                  )}
                  {item.status === 'WAITING_FOR_ADMIN' && (
                    <>
                      <Button size="sm" variant="ghost" disabled={handle.isPending} onClick={() => act(item.id, 'close')}>
                        Đóng
                      </Button>
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setRefusing(item)}>
                        Từ chối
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
          title="Từ chối yêu cầu này?"
          description="Ứng viên sẽ nhận được lý do qua email."
          submitLabel="Từ chối"
          destructive
          disabled={!reason.trim()}
          pending={handle.isPending}
          error={handle.error}
          onClose={close}
          onSubmit={() => handle.mutate({ id: refusing.id, action: 'refuse', reason: reason.trim() }, { onSuccess: close })}
        >
          <NoteField label="Lý do" required value={reason} onChange={setReason} />
        </FormDialog>
      )}
    </>
  )
}

function RetentionForm({ settings }: { settings: PrivacySettings }) {
  const [values, setValues] = useState(settings)
  const save = useSavePrivacySettings()
  const field = (name: keyof PrivacySettings, label: string, max: number, note = '') => (
    <Field label={label} required hint={`1 đến ${max}${note}`}>
      {(control) => <Input {...control} type="number" required min={1} max={max} value={values[name] || ''} onChange={(event) => setValues({ ...values, [name]: event.target.valueAsNumber || 0 })} />}
    </Field>
  )
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate(values, { onSuccess: () => toast.success('Đã lưu cài đặt.'), onError: toastError })
      }}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        {field('daysWithoutConsent', 'Khi ứng viên không đồng ý lưu lâu dài (ngày)', 365, ', tính từ khi đơn cuối cùng kết thúc')}
        {field('talentPoolMonths', 'Khi ứng viên đồng ý nhận gợi ý việc làm (tháng)', 12)}
        {field('requestDueDays', 'Thời hạn trả lời yêu cầu (ngày)', 90)}
      </div>
      <Button type="submit" className="justify-self-start" loading={save.isPending}>
        Lưu
      </Button>
    </form>
  )
}

function Notices() {
  const notices = usePrivacyNotices()
  const [publishing, setPublishing] = useState(false)
  return (
    <Panel title="Thông báo quyền riêng tư">
      <Loaded query={notices} noun="thông báo quyền riêng tư">
        {(items) => (
          <ul className="grid gap-2 text-sm">
            {items.map((notice) => (
              <li key={notice.version}>
                <span className="font-medium">Phiên bản {notice.version}</span> <span className="text-muted-foreground">đăng ngày {formatDateTime(notice.publishedAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
      <Button variant="outline" className="justify-self-start" disabled={!notices.data} onClick={() => setPublishing(true)}>
        Đăng phiên bản mới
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
      title="Đăng thông báo quyền riêng tư mới"
      description="Người nộp đơn mới sẽ đồng ý với phiên bản này. Các phiên bản cũ được giữ lại và không sửa được."
      submitLabel="Đăng"
      disabled={!version.trim() || !content}
      pending={publish.isPending}
      error={publish.error}
      onClose={onClose}
      onSubmit={() =>
        publish.mutate(
          { version: version.trim(), content },
          {
            onSuccess: () => {
              toast.success('Đã đăng thông báo quyền riêng tư.')
              onClose()
            },
          },
        )
      }
    >
      <Field label="Phiên bản" required>
        {(control) => <Input {...control} maxLength={20} value={version} onChange={(event) => setVersion(event.target.value)} />}
      </Field>
      <Field label="Nội dung" required>
        {(control) => <RichTextEditor {...control} value={content} onChange={setContent} />}
      </Field>
    </FormDialog>
  )
}
