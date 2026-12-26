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
        Không tải được thông báo quyền riêng tư.{' '}
        <button type="button" className={linkClasses} onClick={() => refetch()}>
          Thử lại
        </button>
      </p>
    )
  }
  return (
    <>
      <button type="button" className={linkClasses} disabled={!notice} onClick={() => setOpen(true)}>
        Đọc thông báo quyền riêng tư
      </button>
      {notice && (
        <Dialog open={open} onOpenChange={setOpen} title="Thông báo quyền riêng tư" description={`Phiên bản ${notice.version}`} footer={<Button onClick={() => setOpen(false)}>Đóng</Button>}>
          <p className="text-sm whitespace-pre-line">{notice.content}</p>
        </Dialog>
      )}
    </>
  )
}
