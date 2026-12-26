import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { SkillChips } from '@/components/skill-chips'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/state'
import { NoteField } from '@/features/pipeline/form-dialog'
import { errorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { useAnswerHmAction, useHmAction, type HmAction } from './api'

/** UC-03.1: Approve and Reject in the email only open this page; the decision is made here. */
export function HmActionPage() {
  const token = useParams().token!
  const { data, error } = useHmAction(token)
  if (data) return <Decision action={data} token={token} />
  if (error) return <ErrorState title="Không mở được link này" error={error} />
  return <Skeleton className="mx-auto my-10 h-96 max-w-2xl" />
}

function Decision({ action, token }: { action: HmAction; token: string }) {
  const suggested = useSearchParams()[0].get('decision')
  const [comment, setComment] = useState('')
  const answer = useAnswerHmAction(token)
  const decide = (decision: 'APPROVE' | 'REJECT') => answer.mutate({ decision, comment: comment.trim() || undefined })
  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-6 px-4 py-10 sm:px-6">
      <header className="grid gap-1">
        <h1 className="text-[28px] font-bold tracking-tight text-balance">{action.candidateName ?? action.applicationCode}</h1>
        <p className="text-muted-foreground">
          {action.jobTitle} · {action.stageName}
        </p>
      </header>
      <section className="grid gap-5 rounded-xl border bg-card p-6 text-sm shadow-xs">
        {action.skills.length > 0 && <SkillChips skills={action.skills} />}
        <ul className="grid list-disc gap-1 pl-5">
          {action.experience.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
      {answer.isSuccess || action.decision ? (
        <p role="status" className="rounded-xl border bg-card p-6 font-medium">
          {answer.isSuccess ? 'Cảm ơn bạn, quyết định đã được ghi lại.' : `Hồ sơ này đã được ${action.decision === 'APPROVE' ? 'duyệt' : 'từ chối'}.`}
        </p>
      ) : !action.usable ? (
        <p className="rounded-xl border bg-card p-6">Link này không còn dùng được. Hãy đăng nhập trang quản lý để quyết định.</p>
      ) : (
        <section className="grid gap-4">
          <NoteField label="Nhận xét" value={comment} onChange={setComment} />
          {answer.error && (
            <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
              {errorMessage(answer.error)}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button variant={suggested === 'REJECT' ? 'outline' : 'success'} loading={answer.isPending} onClick={() => decide('APPROVE')}>
              Duyệt
            </Button>
            <Button variant={suggested === 'REJECT' ? 'destructive' : 'outline'} loading={answer.isPending} onClick={() => decide('REJECT')}>
              Từ chối
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Bạn trả lời được một lần, trước {formatDateTime(action.expiresAt)} (giờ Việt Nam).</p>
        </section>
      )}
    </div>
  )
}
