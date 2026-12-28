import { ArrowLeft, Download, Eye, Pencil, RefreshCw, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { FileTypeIcon } from '@/components/file-drop'
import { SkillChips } from '@/components/skill-chips'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/state'
import { StageBadge } from '@/features/pipeline/stage-badge'
import { errorMessage } from '@/lib/api'
import { formatDate, formatSize } from '@/lib/format'
import { viewCv } from '@/lib/cv-file'
import { saveFile } from '@/lib/save-file'
import { useSessionUser } from '@/lib/session'
import { sourceLabel } from '@/lib/sources'
import { useCandidate, useReparse, type Candidate, type Cv } from './api'
import { ParseBadge } from './parse-badge'
import { ProfileForm } from './profile-form'

/** SCR-INTERNAL-002: what was read from the CV, and the form to correct it */
export function CandidatePage() {
  const { data: candidate, error, refetch } = useCandidate(Number(useParams().id))
  if (candidate) return <CandidateView key={candidate.id} candidate={candidate} />
  if (error) return <ErrorState title="This candidate could not be opened" error={error} onRetry={refetch} />
  return <Skeleton className="h-120" />
}

function CandidateView({ candidate }: { candidate: Candidate }) {
  const canManage = useSessionUser()?.role !== 'HIRING_MANAGER'
  const [editing, setEditing] = useState(false)
  const parsed = candidate.cvs.find((cv) => cv.parsedData)?.parsedData
  return (
    <div className="grid grid-cols-1 gap-6">
      {canManage && (
        <Link to="/candidates" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Back to candidates
        </Link>
      )}
      <header className="flex flex-wrap items-center gap-5 rounded-xl border bg-card p-6 shadow-xs">
        <Avatar name={candidate.fullName} seed={candidate.id} className="size-16 text-xl" />
        <div className="grid min-w-0 flex-1 basis-44 gap-1 break-words">
          <h1 className="text-2xl font-semibold tracking-tight">{candidate.fullName ?? 'Unnamed candidate'}</h1>
          <p className="text-sm text-muted-foreground">{[candidate.email, candidate.phone].filter(Boolean).join(' · ') || 'No contact details yet'}</p>
          {candidate.source && <p className="text-xs text-muted-foreground">Source: {sourceLabel(candidate.source)}</p>}
        </div>
        {canManage && !editing && (
          <Button variant="outline" onClick={() => setEditing(true)}>
            <Pencil /> Edit profile
          </Button>
        )}
      </header>
      {canManage && candidate.duplicateOfId !== null && (
        <p className="flex gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          <TriangleAlert className="size-4 shrink-0 translate-y-0.5" />
          <span>
            This looks like the same person as{' '}
            <Link to={`/candidates/${candidate.duplicateOfId}`} className="font-medium underline">
              an earlier candidate
            </Link>
            .
          </span>
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {editing ? (
          <ProfileForm candidate={candidate} onDone={() => setEditing(false)} />
        ) : (
          <Panel title="Skills & experience">
            <SkillChips skills={candidate.skills.map((skill) => skill.name)} />
            <Lines title="Work experience" lines={parsed?.experience} />
            <Lines title="Education" lines={parsed?.education} />
          </Panel>
        )}
        <div className="grid grid-cols-1 gap-6">
          <Panel title="Applications">
            {candidate.applications.length === 0 && <p className="text-sm text-muted-foreground">Not in any pipeline.</p>}
            <ul className="divide-y text-sm">
              {candidate.applications.map((application) => (
                <li key={application.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                  <div>
                    <Link to={`/applications/${application.id}`} className="font-medium hover:text-primary hover:underline">
                      {application.jobTitle}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {application.code} · Applied {formatDate(application.appliedAt)}
                    </p>
                  </div>
                  <StageBadge stage={application.status} />
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="CVs">
            {candidate.cvs.length === 0 && <p className="text-sm text-muted-foreground">No CV.</p>}
            {candidate.cvs.map((cv) => (
              <CvRow key={cv.id} cv={cv} candidateId={candidate.id} canManage={canManage} />
            ))}
          </Panel>
        </div>
      </div>
    </div>
  )
}

function Lines({ title, lines }: { title: string; lines: string[] | null | undefined }) {
  if (!lines?.length) return null
  return (
    <div className="grid gap-2 border-t pt-4 text-sm">
      <h3 className="text-xs text-muted-foreground">{title}</h3>
      <ul className="grid gap-2 border-l-2 pl-4">
        {lines.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
    </div>
  )
}

function CvRow({ cv, candidateId, canManage }: { cv: Cv; candidateId: number; canManage: boolean }) {
  const reparse = useReparse()
  return (
    <div className="grid gap-2 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <FileTypeIcon name={cv.fileName} />
        <div className="min-w-32 flex-1">
          <p className="truncate font-medium">{cv.fileName}</p>
          <p className="text-xs text-muted-foreground">
            {formatSize(cv.sizeBytes)} · {formatDate(cv.uploadedAt)}
          </p>
        </div>
        <ParseBadge status={cv.parseStatus} />
        <div className="flex gap-2">
          <Button variant="outline" size="icon" aria-label={`View ${cv.fileName}`} title="View the CV" onClick={() => viewCv(candidateId, cv.id)}>
            <Eye />
          </Button>
          <Button variant="outline" size="icon" aria-label={`Download ${cv.fileName}`} onClick={() => saveFile(`/candidates/${candidateId}/cvs/${cv.id}/file`, cv.fileName)}>
            <Download />
          </Button>
          {canManage && cv.parseStatus !== 'PENDING' && (
            <Button
              variant="outline"
              size="icon"
              aria-label={`Read ${cv.fileName} again`}
              title="Read the CV again"
              disabled={reparse.isPending}
              onClick={() => reparse.mutate({ id: candidateId, cvId: cv.id }, { onError: (error) => toast.error(errorMessage(error)) })}
            >
              <RefreshCw />
            </Button>
          )}
        </div>
      </div>
      {cv.parseMessage && <p className="text-xs text-amber-800">{cv.parseMessage}</p>}
    </div>
  )
}
