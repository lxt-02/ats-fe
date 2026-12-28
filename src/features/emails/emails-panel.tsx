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
    <Panel title="Emails">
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
          <p className="text-sm text-muted-foreground">No emails yet.</p>
        )
      ) : error ? (
        <p className="text-sm text-muted-foreground">{isUnavailable(error) ? 'The email service is not available at the moment.' : errorMessage(error)}</p>
      ) : (
        <Skeleton className="h-10" />
      )}
      {canShare && (
        <Button variant="outline" size="sm" className="justify-self-start" onClick={() => setSharing(true)}>
          <Send /> Share with hiring manager
        </Button>
      )}
      {sharing && (
        <FormDialog
          title="Share this profile with the hiring manager?"
          description="They get an email with the profile and can approve or reject from it."
          submitLabel="Share"
          pending={share.isPending}
          error={share.error}
          onClose={close}
          onSubmit={() =>
            share.mutate(
              { applicationId: application.id, message: message.trim() || undefined },
              {
                onSuccess: () => {
                  toast.success('The profile is being sent to the hiring manager.')
                  setMessage('')
                  close()
                },
              },
            )
          }
        >
          <NoteField label="Message" value={message} onChange={setMessage} />
        </FormDialog>
      )}
    </Panel>
  )
}
