import { Check, Clock, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatDate, formatDateTime, formatMoney } from '@/lib/format'
import { humanize } from '@/lib/labels'
import { cn } from '@/lib/utils'
import type { Approval, Offer, OfferStatus } from './api'
import { APPROVER, salaryRange } from './labels'

const LOOK: Record<OfferStatus, string> = {
  DRAFT: 'bg-muted text-foreground',
  PENDING_APPROVAL: 'bg-amber-50 text-amber-900',
  APPROVED: 'bg-emerald-50 text-emerald-800',
  SENT: 'bg-blue-50 text-blue-800',
  ACCEPTED: 'bg-emerald-50 text-emerald-800',
  DECLINED: 'bg-red-50 text-red-800',
  EXPIRED: 'bg-muted text-muted-foreground',
  WITHDRAWN: 'bg-muted text-muted-foreground',
}

export const OfferStatusBadge = ({ status }: { status: OfferStatus }) => (
  <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium', LOOK[status])}>{humanize(status)}</span>
)

export function OfferFacts({ offer }: { offer: Offer }) {
  return (
    <>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <OfferFact label="Lương cơ bản (trước thuế / tháng)">{offer.baseSalary !== null && offer.currency ? formatMoney(offer.baseSalary, offer.currency) : '—'}</OfferFact>
        <OfferFact label="Mức lương của tin tuyển dụng">{salaryRange(offer.jobSalary)}</OfferFact>
        <OfferFact label="Ngày bắt đầu">{formatDate(offer.startDate)}</OfferFact>
        <OfferFact label={offer.expiresAt ? 'Có hiệu lực đến' : 'Hiệu lực'}>
          {offer.expiresAt ? formatDateTime(offer.expiresAt) : offer.validityDays ? `${offer.validityDays} ngày kể từ khi gửi` : '—'}
        </OfferFact>
        {offer.team && <OfferFact label="Phòng ban">{offer.team.name}</OfferFact>}
        {offer.candidateNotes && <OfferFact label="Ghi chú cho ứng viên">{offer.candidateNotes}</OfferFact>}
        {offer.internalNotes && <OfferFact label="Ghi chú nội bộ">{offer.internalNotes}</OfferFact>}
        {offer.closeReason && <OfferFact label="Lý do">{offer.closeReason}</OfferFact>}
      </dl>
      {offer.approvals.length > 0 && <Approvals approvals={offer.approvals} />}
    </>
  )
}

export function OfferFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium break-words whitespace-pre-line">{children}</dd>
    </div>
  )
}

function Approvals({ approvals }: { approvals: Approval[] }) {
  return (
    <div className="grid gap-2 text-sm">
      <h3 className="text-xs text-muted-foreground">Người duyệt</h3>
      <ul className="grid gap-2">
        {approvals.map((step) => {
          const rejected = step.decision?.startsWith('REJECT')
          const Icon = !step.decidedAt ? Clock : rejected ? X : Check
          return (
            <li key={`${step.submission}-${step.level}`} className="flex gap-2">
              <Icon className={cn('size-4 shrink-0 translate-y-0.5', !step.decidedAt ? 'text-amber-600' : rejected ? 'text-destructive' : 'text-emerald-600')} />
              <div className="grid min-w-0 gap-0.5">
                <p>
                  <span className="font-medium">{step.approver}</span> · {APPROVER[step.role]} · {step.decidedAt ? `${rejected ? 'Đã từ chối' : 'Đã duyệt'} ${formatDateTime(step.decidedAt)}` : 'Đang chờ'}
                </p>
                <p className="text-xs text-muted-foreground">{step.reason}</p>
                {step.comment && <p className="whitespace-pre-line">{step.comment}</p>}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
