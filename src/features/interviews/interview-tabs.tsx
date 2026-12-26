import { PageTabs } from '@/components/ui/page-header'
import { useSessionUser } from '@/lib/session'

export function InterviewTabs() {
  const manages = useSessionUser()?.role !== 'HIRING_MANAGER'
  return (
    <PageTabs
      label="Phỏng vấn"
      tabs={[
        { to: '/interviews', label: 'Mọi buổi phỏng vấn' },
        ...(manages ? [{ to: '/interviews/slots', label: 'Khung giờ đặt lịch' }] : []),
        { to: '/interviews/assignments', label: 'Phân phòng ban' },
      ]}
    />
  )
}
