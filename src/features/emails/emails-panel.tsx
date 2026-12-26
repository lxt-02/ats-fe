import { Send } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { Skeleton } from '@/components/ui/skeleton'
import { FormDialog, NoteField } from '@/features/pipeline/form-dialog'
import type { ApplicationDetail } from '@/features/pipeline/types'
import { errorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { isUnavailable, useApplicationEmails, useShareProfile } from './api'
import { EmailStatusBadge } from './email-status'

/** Emails about one application, and sharing its profile with the hiring manager (UC-02.16) */
export function EmailsPanel({ application, canShare }: { application: ApplicationDetail; canShare: boolean }) {
  const { data: emails, error } = useApplicationEmails(application.id)
  const [sharing, setSharing] = useState(false)
  const [message, setMessage] = useState('')
  const share = useShareProfile()
  const close = () => {
    setSharing(false)
    share.reset()
  }
  return (
    <Panel title="Email">
      {emails ? (
        emails.length > 0 ? (
          <ul className="grid gap-3 text-sm">
            {emails.map((email) => (
              <li key={email.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <EmailStatusBadge status={email.status} />
                <span className="font-medium">{email.subject}</span>
                <span className="text-xs text-muted-foreground">
                  {email.recipient} · {formatDateTime(email.sentAt ?? email.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Chưa có email nào.</p>
        )
      ) : error ? (
        <p className="text-sm text-muted-foreground">{isUnavailable(error) ? 'Hiện chưa kết nối được với dịch vụ email.' : errorMessage(error)}</p>
      ) : (
        <Skeleton className="h-10" />
      )}
      {canShare && (
        <Button variant="outline" size="sm" className="justify-self-start" onClick={() => setSharing(true)}>
          <Send /> Gửi cho trưởng bộ phận xem
        </Button>
      )}
      {sharing && (
        <FormDialog
          title="Gửi hồ sơ này cho trưởng bộ phận?"
          description="Họ nhận email có hồ sơ và có thể duyệt hoặc từ chối ngay trong email."
          submitLabel="Gửi"
          pending={share.isPending}
          error={share.error}
          onClose={close}
          onSubmit={() =>
            share.mutate(
              { applicationId: application.id, message: message.trim() || undefined },
              {
                onSuccess: () => {
                  toast.success('Đang gửi hồ sơ cho trưởng bộ phận.')
                  setMessage('')
                  close()
                },
              },
            )
          }
        >
          <NoteField label="Lời nhắn" value={message} onChange={setMessage} />
        </FormDialog>
      )}
    </Panel>
  )
}
