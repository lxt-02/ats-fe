import { UsersRound } from 'lucide-react'
import { Link } from 'react-router'
import { FilterBar } from '@/components/ui/filter-bar'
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
    header: 'Ứng viên',
    cell: (item) => (
      <>
        <Link to={`/applications/${item.applicationId}`} className="font-medium hover:text-primary hover:underline">
          {item.candidateName ?? 'Ứng viên chưa có tên'}
        </Link>
        <p className="text-xs text-muted-foreground">{item.jobTitle}</p>
      </>
    ),
  },
  { header: 'Phòng ban', cell: (item) => item.team?.name ?? '—' },
  { header: 'Bước', cell: (item) => <StageBadge stage={item.status} /> },
  { header: 'Người duyệt', cell: (item) => <Approver id={item.approvedBy} /> },
  { header: 'Ngày duyệt', cell: (item) => <span className="tabular-nums">{formatDate(item.approvedAt)}</span> },
  { header: 'Nhận xét', cell: (item) => item.comment ?? '—' },
]

/** UC-02.16 */
export function AssignmentsPage() {
  const { values, set } = useUrlFilters('jobId')
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Phân phòng ban" description="Các ứng viên đã được trưởng bộ phận duyệt và phòng ban nhận họ" />
      <InterviewTabs />
      <FilterBar>
        <JobFilter value={values.jobId} onChange={(value) => set('jobId', value)} allLabel="Mọi tin tuyển dụng" />
      </FilterBar>
      <DataTable
        columns={COLUMNS}
        query={useAssignments(values.jobId)}
        rowKey={(item) => item.applicationId}
        noun="ứng viên"
        empty={{ title: 'Chưa có ứng viên nào được duyệt.', text: 'Ứng viên hiện ở đây sau khi trưởng bộ phận duyệt.', icon: UsersRound }}
      />
    </div>
  )
}

function Approver({ id }: { id: number | null }) {
  const { data } = useUser(id)
  return data?.fullName ?? '—'
}
