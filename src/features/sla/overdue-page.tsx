import { AlarmClockCheck } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { DataTable, type Column } from '@/components/ui/data-table'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { StageBadge } from '@/features/pipeline/stage-badge'
import { formatDateTime } from '@/lib/format'
import { humanize } from '@/lib/labels'
import { useUrlFilters } from '@/lib/use-url-filters'
import { useOverdueApplications, useSlaAlerts, type OverdueApplication } from './api'

const COLUMNS: Column<OverdueApplication>[] = [
  {
    header: 'Ứng viên',
    cell: (item) => (
      <>
        <Link to={`/applications/${item.applicationId}`} className="font-medium hover:text-primary hover:underline">
          {item.candidateName ?? item.applicationCode}
        </Link>
        <p className="text-xs text-muted-foreground">{item.jobTitle}</p>
      </>
    ),
  },
  { header: 'Bước', cell: (item) => <StageBadge stage={item.stage} /> },
  {
    header: 'Người phụ trách',
    cell: (item) => (
      <>
        {item.ownerName ?? '—'}
        <p className="text-xs text-muted-foreground">{humanize(item.ownerRole)}</p>
      </>
    ),
  },
  { header: 'Hạn xử lý', cell: (item) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(item.dueAt)}</span> },
  {
    header: 'Thời gian còn lại',
    cell: (item) => <Badge tone={item.overdue ? 'bad' : 'warning'}>{item.overdue ? `Trễ ${duration(-item.minutesLeft)}` : `Còn ${duration(item.minutesLeft)}`}</Badge>,
  },
]

function duration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  return hours > 0 ? `${hours} giờ ${minutes % 60} phút` : `${minutes} phút`
}

/** UC-02.24 */
export function OverduePage() {
  const { page, setPage } = useUrlFilters()
  const alerts = useSlaAlerts()
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Đơn quá hạn" description="Các đơn đã dùng từ 80% thời hạn của bước hiện tại. Thời gian tính theo giờ làm việc." />
      <DataTable
        columns={COLUMNS}
        query={useOverdueApplications(page)}
        rowKey={(item) => item.applicationId}
        noun="đơn"
        empty={{ title: 'Không có đơn nào sắp hết hạn.', text: 'Đơn sẽ hiện ở đây trước khi hết thời hạn của bước.', icon: AlarmClockCheck }}
        onPage={setPage}
      />
      {!!alerts.data?.length && (
        <Panel title="Cảnh báo">
          <ul className="grid gap-3 text-sm">
            {alerts.data.map((alert) => (
              <li key={alert.id} className="flex flex-wrap items-center gap-3">
                <Badge tone={alert.level === 'WARNING' ? 'warning' : 'bad'}>{humanize(alert.level)}</Badge>
                <Link to={`/applications/${alert.applicationId}`} className="hover:text-primary hover:underline">
                  {alert.message}
                </Link>
                <span className="text-xs text-muted-foreground">{formatDateTime(alert.raisedAt)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}
