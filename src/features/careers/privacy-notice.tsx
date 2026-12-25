import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { usePrivacyNotice } from './api'

/** Opens the notice that the applicant agrees to (BRULE-26). */
export function PrivacyNoticeLink() {
  const [open, setOpen] = useState(false)
  const { data: notice, error, refetch } = usePrivacyNotice()
  const linkClasses = 'text-primary underline underline-offset-2'

  if (error) {
    return (
      <p className="text-xs text-destructive">
        The privacy notice could not be loaded.{' '}
        <button type="button" className={linkClasses} onClick={() => refetch()}>
          Try again
        </button>
      </p>
    )
  }
  return (
    <>
      <button type="button" className={linkClasses} disabled={!notice} onClick={() => setOpen(true)}>
        Read the privacy notice
      </button>
      {notice && (
        <Dialog open={open} onOpenChange={setOpen} title="Privacy notice" description={`Version ${notice.version}`} footer={<Button onClick={() => setOpen(false)}>Close</Button>}>
          <p className="text-sm whitespace-pre-line">{notice.content}</p>
        </Dialog>
      )}
    </>
  )
}
