import { CalendarDays, Download, MapPin, User } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { Skeleton } from '@/components/ui/skeleton'
import { errorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { humanize } from '@/lib/labels'
import { saveFile } from '@/lib/save-file'
import { cn } from '@/lib/utils'
import { CancelInterviewDialog, RescheduleDialog } from './interview-dialogs'
import type { Interview } from './types'

export function InterviewsPanel({ interviews, error, canManage }: { interviews: Interview[] | undefined; error: unknown; canManage: boolean }) {
  return (
    <Panel title="Phỏng vấn">
      {interviews ? (
        interviews.length > 0 ? (
          <ul className="grid gap-3">
            {interviews.map((interview) => (
              <InterviewItem key={interview.id} interview={interview} canManage={canManage} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Chưa có buổi phỏng vấn nào.</p>
        )
      ) : error ? (
        <p className="text-sm text-destructive">{errorMessage(error)}</p>
      ) : (
        <Skeleton className="h-20" />
      )}
    </Panel>
  )
}

function InterviewItem({ interview, canManage }: { interview: Interview; canManage: boolean }) {
  const [dialog, setDialog] = useState<'reschedule' | 'cancel' | null>(null)
  const { notes, location } = interview
  return (
    <li className="grid gap-2 rounded-lg border p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2 font-medium">
        {interview.round === 'TECHNICAL' ? 'Phỏng vấn kỹ thuật' : 'Phỏng vấn trưởng bộ phận'}
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs">{humanize(interview.status)}</span>
        {notes?.result && (
          <span className={cn('rounded-full px-2.5 py-0.5 text-xs', notes.result === 'PASS' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800')}>
            {humanize(notes.result)}
            {notes.score !== null && ` · Điểm ${notes.score}`}
          </span>
        )}
      </div>
      <Line icon={<CalendarDays />}>
        {formatDateTime(interview.scheduledAt)} · {interview.durationMinutes} phút
      </Line>
      <Line icon={<User />}>
        {interview.interviewer.name} · {interview.interviewer.email}
      </Line>
      {location && (
        <Line icon={<MapPin />}>
          {/^https?:\/\//i.test(location) ? (
            <a href={location} target="_blank" rel="noreferrer" className="text-primary hover:underline">
              {location}
            </a>
          ) : (
            location
          )}
        </Line>
      )}
      {notes?.comments && <p className="text-muted-foreground">{notes.comments}</p>}
      {interview.cancelReason && <p className="text-muted-foreground">Lý do: {interview.cancelReason}</p>}
      <div className="flex flex-wrap gap-2 empty:hidden">
        {canManage && interview.status === 'SCHEDULED' && (
          <>
            <Button size="sm" variant="outline" onClick={() => setDialog('reschedule')}>
              Đổi lịch
            </Button>
            {interview.templateId !== null && (
              <Button size="sm" variant="outline" onClick={() => saveFile(`/interview-templates/${interview.templateId}/file`, 'interview-notes.xlsx')}>
                <Download /> Mẫu phiếu
              </Button>
            )}
            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDialog('cancel')}>
              Hủy phỏng vấn
            </Button>
          </>
        )}
        {notes?.fileName && (
          <Button size="sm" variant="outline" onClick={() => saveFile(`/interviews/${interview.id}/notes/file`, notes.fileName!)}>
            <Download /> Phiếu phỏng vấn
          </Button>
        )}
      </div>
      {dialog === 'reschedule' && <RescheduleDialog interview={interview} onClose={() => setDialog(null)} />}
      {dialog === 'cancel' && <CancelInterviewDialog interview={interview} onClose={() => setDialog(null)} />}
    </li>
  )
}

function Line({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="flex gap-2 [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:translate-y-0.5 [&>svg]:text-muted-foreground">
      {icon} <span className="min-w-0 break-words">{children}</span>
    </p>
  )
}
