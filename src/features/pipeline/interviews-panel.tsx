import { CalendarDays, Download, MapPin, User } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { Skeleton } from '@/components/ui/skeleton'
import { errorMessage } from '@/lib/api'
import { formatDateTime, humanize } from '@/lib/format'
import { saveFile } from '@/lib/save-file'
import { cn } from '@/lib/utils'
import { CancelInterviewDialog, RescheduleDialog } from './interview-dialogs'
import type { Interview } from './types'

export function InterviewsPanel({ interviews, error, canManage }: { interviews: Interview[] | undefined; error: unknown; canManage: boolean }) {
  return (
    <Panel title="Interviews">
      {interviews ? (
        interviews.length > 0 ? (
          <ul className="grid gap-3">
            {interviews.map((interview) => (
              <InterviewItem key={interview.id} interview={interview} canManage={canManage} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No interviews yet.</p>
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
        {interview.round === 'TECHNICAL' ? 'Technical interview' : 'HM interview'}
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs">{humanize(interview.status)}</span>
        {notes?.result && (
          <span className={cn('rounded-full px-2.5 py-0.5 text-xs', notes.result === 'PASS' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800')}>
            {humanize(notes.result)}
            {notes.score !== null && ` · Score ${notes.score}`}
          </span>
        )}
      </div>
      <Line icon={<CalendarDays />}>
        {formatDateTime(interview.scheduledAt)} (GMT+7) · {interview.durationMinutes} min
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
      {interview.cancelReason && <p className="text-muted-foreground">Reason: {interview.cancelReason}</p>}
      <div className="flex flex-wrap gap-2 empty:hidden">
        {canManage && interview.status === 'SCHEDULED' && (
          <>
            <Button size="sm" variant="outline" onClick={() => setDialog('reschedule')}>
              Reschedule
            </Button>
            {interview.templateId !== null && (
              <Button size="sm" variant="outline" onClick={() => saveFile(`/interview-templates/${interview.templateId}/file`, 'interview-notes.xlsx')}>
                <Download /> Notes template
              </Button>
            )}
            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDialog('cancel')}>
              Cancel interview
            </Button>
          </>
        )}
        {notes?.fileName && (
          <Button size="sm" variant="outline" onClick={() => saveFile(`/interviews/${interview.id}/notes/file`, notes.fileName!)}>
            <Download /> Interview Notes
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
