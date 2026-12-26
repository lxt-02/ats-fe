import { PageTabs } from '@/components/ui/page-header'
import { useSessionUser } from '@/lib/session'

export function InterviewTabs() {
  const manages = useSessionUser()?.role !== 'HIRING_MANAGER'
  return (
    <PageTabs
      label="Interviews"
      tabs={[
        { to: '/interviews', label: 'All interviews' },
        ...(manages ? [{ to: '/interviews/slots', label: 'Booking slots' }] : []),
        { to: '/interviews/assignments', label: 'Team assignments' },
      ]}
    />
  )
}
