import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CheckboxField } from '@/components/ui/checkbox-field'
import { Panel } from '@/components/ui/panel'
import { Skeleton } from '@/components/ui/skeleton'
import { openLocalEmailLink } from '@/features/auth/local-email-link'
import { FormDialog, NoteField } from '@/features/pipeline/form-dialog'
import type { ApplicationDetail } from '@/features/pipeline/types'
import { ApiError, errorMessage } from '@/lib/api'
import { useSessionUser } from '@/lib/session'
import { useOfferAction, useOffers, useWithdrawOffer, type Offer } from './api'
import { DecideOffer } from './decide-offer'
import { waitsForManager } from './labels'
import { OfferFacts, OfferStatusBadge } from './offer-details'
import { OfferFormDialog } from './offer-form-dialog'

const OPEN: Offer['status'][] = ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'SENT']

/** Offers of one application (UC-02.19, UC-02.20). Salaries are for the job's recruiter and the approvers only (NFR-SEC-10). */
export function OffersPanel({ application }: { application: ApplicationDetail }) {
  const role = useSessionUser()?.role
  const relevant = ['OFFERED', 'HIRED', 'OFFER_DECLINED', 'REJECTED'].includes(application.status)
  const { data: offers, error } = useOffers(application.id, relevant && role !== 'ADMIN')
  const [editing, setEditing] = useState<{ offer: Offer | null } | null>(null)

  if (!relevant || role === 'ADMIN') return null
  // Nobody asked this user to approve an offer, or the job belongs to another recruiter.
  if (error instanceof ApiError && error.status === 403) return null
  if (application.status === 'REJECTED' && !offers?.length) return null

  const manages = role === 'RECRUITER' && application.status === 'OFFERED'
  const newest = offers?.[0]
  return (
    <Panel title="Thư mời nhận việc">
      {error ? (
        <p className="text-sm text-destructive">{errorMessage(error)}</p>
      ) : !offers ? (
        <Skeleton className="h-24" />
      ) : (
        <>
          {offers.length === 0 && <p className="text-sm text-muted-foreground">Chưa có thư mời. Cần gửi một thư mời đã được duyệt thì mới tuyển được ứng viên.</p>}
          {offers.map((offer) => (
            <article key={offer.id} className="grid grid-cols-1 gap-4 rounded-lg border p-4">
              <h3 className="flex flex-wrap items-center gap-2 text-sm font-medium">
                Phiên bản {offer.versionNo} <OfferStatusBadge status={offer.status} />
              </h3>
              <OfferFacts offer={offer} />
              <div className="flex flex-wrap gap-2 empty:hidden">
                {role === 'HIRING_MANAGER' && waitsForManager(offer) && <DecideOffer offer={offer} />}
                {manages && <RecruiterActions offer={offer} newest={offer === newest} onEdit={() => setEditing({ offer })} />}
              </div>
            </article>
          ))}
          {manages && !(newest && OPEN.includes(newest.status)) && (
            <Button className="justify-self-start" onClick={() => setEditing({ offer: null })}>
              Tạo thư mời
            </Button>
          )}
        </>
      )}
      {editing && (
        <OfferFormDialog
          applicationId={application.id}
          candidateName={application.candidateName ?? 'ứng viên này'}
          offer={editing.offer}
          onClose={() => setEditing(null)}
        />
      )}
    </Panel>
  )
}

function RecruiterActions({ offer, newest, onEdit }: { offer: Offer; newest: boolean; onEdit: () => void }) {
  const action = useOfferAction()
  const [withdrawing, setWithdrawing] = useState(false)
  const run = (name: 'submit' | 'send' | 'revise', done: string) =>
    action.mutate(
      { id: offer.id, action: name },
      { onSuccess: ({ message }) => toast.success(name === 'submit' && message ? message : done), onError: (error) => toast.error(errorMessage(error)) },
    )

  const { status } = offer
  const revisable = newest && ['APPROVED', 'SENT', 'EXPIRED', 'WITHDRAWN', 'DECLINED'].includes(status)
  return (
    <>
      {status === 'DRAFT' && (
        <>
          <Button size="sm" disabled={action.isPending} onClick={() => run('submit', 'Đã gửi thư mời đi duyệt.')}>
            Gửi duyệt
          </Button>
          <Button size="sm" variant="outline" onClick={onEdit}>
            Sửa
          </Button>
        </>
      )}
      {status === 'APPROVED' && (
        <Button size="sm" disabled={action.isPending} onClick={() => run('send', 'Đã gửi thư mời cho ứng viên.')}>
          Gửi cho ứng viên
        </Button>
      )}
      {status === 'SENT' && import.meta.env.VITE_LOCAL_LOGIN && (
        <Button size="sm" variant="outline" onClick={() => void openLocalEmailLink('offer', offer.id)}>
          <ExternalLink /> Mở trang của ứng viên (chạy thử trên máy)
        </Button>
      )}
      {revisable && (
        <Button size="sm" variant="outline" disabled={action.isPending} onClick={() => run('revise', 'Đã tạo bản nháp mới với cùng nội dung.')}>
          Tạo bản sửa
        </Button>
      )}
      {['DRAFT', 'APPROVED', 'SENT'].includes(status) && (
        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setWithdrawing(true)}>
          {status === 'DRAFT' ? 'Bỏ bản nháp' : 'Thu hồi'}
        </Button>
      )}
      {withdrawing && <WithdrawDialog offer={offer} onClose={() => setWithdrawing(false)} />}
    </>
  )
}

function WithdrawDialog({ offer, onClose }: { offer: Offer; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const [closeApplication, setCloseApplication] = useState(false)
  const withdraw = useWithdrawOffer()
  const label = offer.status === 'DRAFT' ? 'Bỏ bản nháp' : 'Thu hồi'
  return (
    <FormDialog
      title={`${label} thư mời này?`}
      submitLabel={label}
      destructive
      disabled={closeApplication && !reason.trim()}
      pending={withdraw.isPending}
      error={withdraw.error}
      onClose={onClose}
      onSubmit={() =>
        withdraw.mutate(
          { id: offer.id, reason: reason.trim() || undefined, closeApplication },
          {
            onSuccess: () => {
              toast.success(closeApplication ? 'Đã thu hồi thư mời và loại ứng viên.' : 'Đã thu hồi thư mời.')
              onClose()
            },
          },
        )
      }
    >
      <NoteField label="Lý do" required={closeApplication} value={reason} onChange={setReason} />
      <CheckboxField label="Loại luôn ứng viên này" checked={closeApplication} onCheckedChange={setCloseApplication} />
    </FormDialog>
  )
}
