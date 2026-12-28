import { UsersRound } from 'lucide-react'
import { Link } from 'react-router'
import { DataTable, type Column } from '@/components/ui/data-table'
import { PageHeader } from '@/components/ui/page-header'
import { useUser } from '@/features/directory/api'
import { JobFilter } from '@/features/jobs/job-filter'
import { StageBadge } from '@/features/pipeline/stage-badge'
import { formatDate } from '@/lib/format'
import { useUrlFilters } from '@/lib/use-url-filters'
import { useAssignments, type Assignment } from './api'
import { InterviewTabs } from './interview-tabs'

const COLUMNS: Column<Assignment>[] = [
  {
    header: 'Candidate',
    cell: (item) => (
      <>
        <Link to={`/applications/${item.applicationId}`} className="font-medium hover:text-primary hover:underline">
          {item.candidateName ?? 'Unnamed candidate'}
        </Link>
        <p className="text-xs text-muted-foreground">{item.jobTitle}</p>
      </>
    ),
  },
  { header: 'Team', cell: (item) => item.team?.name ?? '—' },
  { header: 'Stage', cell: (item) => <StageBadge stage={item.status} /> },
  { header: 'Approved by', cell: (item) => <Approver id={item.approvedBy} /> },
  { header: 'Approved on', cell: (item) => <span className="tabular-nums">{formatDate(item.approvedAt)}</span> },
  { header: 'Comment', cell: (item) => item.comment ?? '—' },
]

/** UC-02.16 */
export function AssignmentsPage() {
  const { values, set } = useUrlFilters('jobId')
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Team assignments" description="Candidates approved by a hiring manager, and the team that takes them">
        <JobFilter value={values.jobId} onChange={(value) => set('jobId', value)} allLabel="All jobs" />
      </PageHeader>
      <InterviewTabs />
      <DataTable
        columns={COLUMNS}
        query={useAssignments(values.jobId)}
        rowKey={(item) => item.applicationId}
        noun="assignments"
        empty={{ title: 'No approved candidates yet.', text: 'They appear here after the hiring manager approves them.', icon: UsersRound }}
      />
    </div>
  )
}

function Approver({ id }: { id: number | null }) {
  const { data } = useUser(id)
  return data?.fullName ?? '—'
}
