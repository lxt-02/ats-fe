import { CircleCheck } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/state'
import { FormDialog, NoteField } from '@/features/pipeline/form-dialog'
import { formatDate, formatDateTime, formatMoney } from '@/lib/format'
import { useAnswerOffer, usePublicOffer, type PublicOffer } from './api'
import { OfferFact } from './offer-details'

/** UC-01.12: opened from the link in the offer email, without signing in. Opening it changes nothing (BRULE-20). */
export function CandidateOfferPage() {
  const token = useParams().token!
  const { data: offer, error } = usePublicOffer(token)
  if (offer) return <OfferView offer={offer} token={token} />
  if (error) return <ErrorState title="Không mở được thư mời này" error={error} />
  return <Skeleton className="mx-auto my-10 h-96 max-w-2xl" />
}

function OfferView({ offer, token }: { offer: PublicOffer; token: string }) {
  const [dialog, setDialog] = useState<'accept' | 'decline' | null>(null)
  const [reason, setReason] = useState('')
  const answer = useAnswerOffer(token)
  const accepting = dialog === 'accept'
  const close = () => {
    setDialog(null)
    answer.reset()
  }

  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-6 px-4 py-10 sm:px-6">
      <header className="grid gap-1">
        <h1 className="text-[28px] font-bold tracking-tight text-balance">Thư mời nhận việc: {offer.jobTitle}</h1>
        <p className="text-muted-foreground">Chào {offer.candidateName ?? 'candidate'}, chúng tôi mời bạn về làm việc cùng chúng tôi.</p>
      </header>
      <dl className="grid gap-5 rounded-xl border bg-card p-6 shadow-xs sm:grid-cols-2">
        <OfferFact label="Lương cơ bản (trước thuế / tháng)">{formatMoney(offer.baseSalary, offer.currency)}</OfferFact>
        <OfferFact label="Ngày bắt đầu">{formatDate(offer.startDate)}</OfferFact>
        {offer.team && <OfferFact label="Phòng ban">{offer.team}</OfferFact>}
        <OfferFact label="Trả lời trước">{formatDateTime(offer.expiresAt)} (giờ Việt Nam)</OfferFact>
        {offer.notes && <OfferFact label="Ghi chú">{offer.notes}</OfferFact>}
      </dl>
      {offer.answer ? (
        <p role="status" className="flex gap-3 rounded-xl border bg-card p-6 font-medium">
          <CircleCheck className="size-6 shrink-0 text-success" />
          {offer.answer === 'ACCEPTED' ? 'Bạn đã nhận lời. Chúng tôi rất mong được làm việc cùng bạn!' : 'Bạn đã từ chối thư mời này. Cảm ơn bạn đã cho chúng tôi biết.'}
        </p>
      ) : (
        <div className="flex flex-wrap gap-3">
          <Button variant="success" onClick={() => setDialog('accept')}>
            Nhận việc
          </Button>
          <Button variant="outline" onClick={() => setDialog('decline')}>
            Từ chối
          </Button>
        </div>
      )}
      {dialog && (
        <FormDialog
          title={accepting ? 'Đồng ý nhận việc?' : 'Từ chối thư mời này?'}
          description={accepting ? `Bạn sắp đồng ý nhận vị trí ${offer.jobTitle}. Sau đó bạn không tự đổi lại trên trang này được.` : 'Sau khi gửi, bạn không đổi lại được.'}
          submitLabel={accepting ? 'Nhận việc' : 'Từ chối thư mời'}
          destructive={!accepting}
          pending={answer.isPending}
          error={answer.error}
          onClose={close}
          onSubmit={() => answer.mutate({ accepted: accepting, reason: accepting ? undefined : reason.trim() || undefined }, { onSuccess: close })}
        >
          {!accepting && <NoteField label="Lý do (không bắt buộc)" value={reason} onChange={(value) => setReason(value.slice(0, 1000))} />}
        </FormDialog>
      )}
    </div>
  )
}
