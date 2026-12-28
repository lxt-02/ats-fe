import { AlarmClockCheck } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { DataTable, type Column } from '@/components/ui/data-table'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { StageBadge } from '@/features/pipeline/stage-badge'
import { formatDateTime, humanize } from '@/lib/format'
import { useUrlFilters } from '@/lib/use-url-filters'
import { useOverdueApplications, useSlaAlerts, type OverdueApplication } from './api'

const COLUMNS: Column<OverdueApplication>[] = [
  {
    header: 'Candidate',
    cell: (item) => (
      <>
        <Link to={`/applications/${item.applicationId}`} className="font-medium hover:text-primary hover:underline">
          {item.candidateName ?? item.applicationCode}
        </Link>
        <p className="text-xs text-muted-foreground">{item.jobTitle}</p>
      </>
    ),
  },
  { header: 'Stage', cell: (item) => <StageBadge stage={item.stage} /> },
  {
    header: 'Owner',
    cell: (item) => (
      <>
        {item.ownerName ?? '—'}
        <p className="text-xs text-muted-foreground">{humanize(item.ownerRole)}</p>
      </>
    ),
  },
  { header: 'Due (GMT+7)', cell: (item) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(item.dueAt)}</span> },
  {
    header: 'Time left',
    cell: (item) => <Badge tone={item.overdue ? 'bad' : 'warning'}>{item.overdue ? `${duration(-item.minutesLeft)} late` : `${duration(item.minutesLeft)} left`}</Badge>,
  },
]

function duration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  return hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`
}

/** UC-02.24 */
export function OverduePage() {
  const { page, setPage } = useUrlFilters()
  const alerts = useSlaAlerts()
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Overdue applications" description="Applications that used at least 80% of the time limit of their stage. Time is counted in working hours." />
      <DataTable
        columns={COLUMNS}
        query={useOverdueApplications(page)}
        rowKey={(item) => item.applicationId}
        noun="applications"
        empty={{ title: 'Nothing is due.', text: 'Applications appear here before their stage limit is reached.', icon: AlarmClockCheck }}
        onPage={setPage}
      />
      {!!alerts.data?.length && (
        <Panel title="Alerts">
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
