import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Pagination } from '@/components/ui/pagination'
import { Panel } from '@/components/ui/panel'
import { Skeleton } from '@/components/ui/skeleton'
import { useJob } from '@/features/jobs/api'
import { FormDialog } from '@/features/pipeline/form-dialog'
import { StageBadge } from '@/features/pipeline/stage-badge'
import { errorMessage } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { humanize } from '@/lib/labels'
import { RANKED_PAGE_SIZE, useInvitePastCandidates, usePastCandidates, useRankedApplications, type Match, type PastCandidate } from './api'

const MAX_INVITATIONS = 20

/** UC-02.22 View ranked candidates, UC-02.23 Find past candidates for a job */
export function MatchingPage() {
  const jobId = Number(useParams().id)
  const { data: job } = useJob(jobId)
  return (
    <div className="grid grid-cols-1 gap-6">
      <header className="grid gap-2">
        <Link to={`/jobs/${jobId}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Về tin tuyển dụng
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Độ phù hợp{job && `: ${job.title}`}</h1>
        <p className="text-sm text-muted-foreground">Điểm so sánh kỹ năng và kinh nghiệm trong CV với tin tuyển dụng. Điểm chỉ để tham khảo, không tự chuyển bước hay loại ai.</p>
      </header>
      <RankedApplications jobId={jobId} />
      {job?.status === 'PUBLISHED' && <PastCandidates jobId={jobId} />}
    </div>
  )
}

function RankedApplications({ jobId }: { jobId: number }) {
  const [page, setPage] = useState(1)
  const { data, error } = useRankedApplications(jobId, page)
  return (
    <Panel title="Xếp hạng các đơn">
      {data ? (
        data.items.length > 0 ? (
          <>
            <ul className="grid gap-3">
              {data.items.map((item) => (
                <li key={item.applicationId} className="grid gap-2 rounded-lg border p-4 text-sm">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link to={`/applications/${item.applicationId}`} className="font-medium text-primary hover:underline">
                      {item.candidateName ?? 'Ứng viên chưa có tên'}
                    </Link>
                    <StageBadge stage={item.status} />
                    <span className="text-xs text-muted-foreground">{item.applicationCode}</span>
                    {item.match && <Score match={item.match} />}
                  </div>
                  {item.match ? <Explanation match={item.match} /> : <p className="text-muted-foreground">{item.calculating ? 'Đang đọc CV...' : 'Chưa có điểm.'}</p>}
                </li>
              ))}
            </ul>
            {data.totalPages > 1 && <Pagination noun="đơn" size={RANKED_PAGE_SIZE} page={data.page} totalPages={data.totalPages} total={data.totalElements} onPage={setPage} />}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Chưa có đơn nào để xếp hạng.</p>
        )
      ) : error ? (
        <p className="text-sm text-destructive">{errorMessage(error)}</p>
      ) : (
        <Skeleton className="h-40" />
      )}
    </Panel>
  )
}

const Score = ({ match }: { match: Match }) => (
  <span className="ml-auto text-lg font-semibold tabular-nums">
    {match.score}
    <span className="text-xs font-normal text-muted-foreground"> / 100</span>
  </span>
)

function Explanation({ match }: { match: Match }) {
  return (
    <div className="grid gap-1 text-xs text-muted-foreground">
      <p>{match.parts.map((part) => `${humanize(part.type)} ${part.points}/${part.weight}`).join(' · ')}</p>
      {match.matchedSkills.length > 0 && <p>Có: {match.matchedSkills.join(', ')}</p>}
      {match.missingSkills.length > 0 && <p>Thiếu: {match.missingSkills.join(', ')}</p>}
      {match.minExperienceYears > 0 && (
        <p className={match.incomplete ? 'text-amber-800' : undefined}>
          {match.incomplete
            ? 'Không tìm thấy số năm kinh nghiệm trong CV. Hãy nhập vào hồ sơ ứng viên để tính đủ điểm.'
            : `Kinh nghiệm: ${match.experienceYears} năm, cần ${match.minExperienceYears}`}
        </p>
      )}
    </div>
  )
}

function PastCandidates({ jobId }: { jobId: number }) {
  const { data: candidates, error } = usePastCandidates(jobId)
  const [selected, setSelected] = useState<number[]>([])
  const [confirming, setConfirming] = useState(false)
  const invite = useInvitePastCandidates(jobId)
  const chosen = (candidates ?? []).filter((item) => selected.includes(item.candidateId))

  const send = () =>
    invite.mutate(
      { candidateIds: chosen.map((item) => item.candidateId), confirmed: chosen.some((item) => item.invitedElsewhereAt) },
      {
        onSuccess: ({ invited }) => {
          toast.success(`Đã mời ${invited} ứng viên.`)
          setSelected([])
          setConfirming(false)
        },
      },
    )
  const toggle = (id: number, checked: boolean) => setSelected((ids) => (checked ? [...ids, id] : ids.filter((item) => item !== id)))

  return (
    <Panel title="Ứng viên cũ phù hợp">
      <p className="text-sm text-muted-foreground">Chỉ gồm người đã đồng ý nhận tin về công việc khác và chưa nộp đơn cho tin này.</p>
      {candidates ? (
        candidates.length > 0 ? (
          <>
            <ul className="grid gap-3">
              {candidates.map((item) => (
                <PastCandidateItem
                  key={item.candidateId}
                  item={item}
                  checked={selected.includes(item.candidateId)}
                  disabled={item.invitedAt !== null || (chosen.length >= MAX_INVITATIONS && !selected.includes(item.candidateId))}
                  onChange={(checked) => toggle(item.candidateId, checked)}
                />
              ))}
            </ul>
            <Button className="justify-self-start" disabled={chosen.length === 0} onClick={() => setConfirming(true)}>
              Mời ứng tuyển{chosen.length > 0 && ` (${chosen.length})`}
            </Button>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Chưa có ứng viên cũ nào phù hợp.</p>
        )
      ) : error ? (
        <p className="text-sm text-destructive">{errorMessage(error)}</p>
      ) : (
        <Skeleton className="h-24" />
      )}
      {confirming && (
        <FormDialog
          title={`Mời ${chosen.length} ứng viên nộp đơn?`}
          description="Họ sẽ nhận email có link tới tin tuyển dụng này."
          submitLabel="Gửi lời mời"
          pending={invite.isPending}
          error={invite.error}
          onClose={() => {
            setConfirming(false)
            invite.reset()
          }}
          onSubmit={send}
        >
          {chosen.some((item) => item.invitedElsewhereAt) && (
            <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">Có người đã được mời cho một tin khác trong 30 ngày qua.</p>
          )}
        </FormDialog>
      )}
    </Panel>
  )
}

interface PastCandidateItemProps {
  item: PastCandidate
  checked: boolean
  disabled: boolean
  onChange: (checked: boolean) => void
}

function PastCandidateItem({ item, checked, disabled, onChange }: PastCandidateItemProps) {
  const name = item.candidateName ?? 'Ứng viên chưa có tên'
  return (
    <li className="flex gap-3 rounded-lg border p-4 text-sm">
      <Checkbox className="mt-0.5" aria-label={`Chọn ${name}`} checked={checked} disabled={disabled} onCheckedChange={(value) => onChange(value === true)} />
      <div className="grid min-w-0 flex-1 gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <Link to={`/candidates/${item.candidateId}`} className="font-medium text-primary hover:underline">
            {name}
          </Link>
          {item.invitedAt && <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs">Đã mời {formatDate(item.invitedAt)}</span>}
          <Score match={item.match} />
        </div>
        <Explanation match={item.match} />
      </div>
    </li>
  )
}
