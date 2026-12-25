import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CheckboxField } from '@/components/ui/checkbox-field'
import { Panel } from '@/components/ui/panel'
import { Skeleton } from '@/components/ui/skeleton'
import { FormDialog, NoteField } from '@/features/pipeline/form-dialog'
import type { ApplicationDetail } from '@/features/pipeline/types'
import { ApiError, errorMessage } from '@/lib/api'
import { useSessionUser } from '@/lib/session'
import { createLocalOfferLink, useOfferAction, useOffers, useWithdrawOffer, type Offer } from './api'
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
    <Panel title="Offers">
      {error ? (
        <p className="text-sm text-destructive">{errorMessage(error)}</p>
      ) : !offers ? (
        <Skeleton className="h-24" />
      ) : (
        <>
          {offers.length === 0 && <p className="text-sm text-muted-foreground">No offer yet. The candidate can be hired once an approved offer was sent.</p>}
          {offers.map((offer) => (
            <article key={offer.id} className="grid grid-cols-1 gap-4 rounded-lg border p-4">
              <h3 className="flex flex-wrap items-center gap-2 text-sm font-medium">
                Version {offer.versionNo} <OfferStatusBadge status={offer.status} />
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
              Create offer
            </Button>
          )}
        </>
      )}
      {editing && (
        <OfferFormDialog
          applicationId={application.id}
          candidateName={application.candidateName ?? 'this candidate'}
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
  const openCandidatePage = async () => {
    // Opened before the request, while the browser still counts it as the answer to the click.
    const tab = window.open('', '_blank')
    try {
      const url = `/offers/${await createLocalOfferLink(offer.id)}`
      if (tab) tab.location.href = url
      else window.location.assign(url)
    } catch (error) {
      tab?.close()
      toast.error(errorMessage(error))
    }
  }

  const { status } = offer
  const revisable = newest && ['APPROVED', 'SENT', 'EXPIRED', 'WITHDRAWN', 'DECLINED'].includes(status)
  return (
    <>
      {status === 'DRAFT' && (
        <>
          <Button size="sm" disabled={action.isPending} onClick={() => run('submit', 'Offer submitted for approval.')}>
            Submit for approval
          </Button>
          <Button size="sm" variant="outline" onClick={onEdit}>
            Edit
          </Button>
        </>
      )}
      {status === 'APPROVED' && (
        <Button size="sm" disabled={action.isPending} onClick={() => run('send', 'Offer sent to the candidate.')}>
          Send to candidate
        </Button>
      )}
      {status === 'SENT' && import.meta.env.VITE_LOCAL_LOGIN && (
        <Button size="sm" variant="outline" onClick={() => void openCandidatePage()}>
          <ExternalLink /> Open candidate's page (local test)
        </Button>
      )}
      {revisable && (
        <Button size="sm" variant="outline" disabled={action.isPending} onClick={() => run('revise', 'New draft created with the same terms.')}>
          Revise
        </Button>
      )}
      {['DRAFT', 'APPROVED', 'SENT'].includes(status) && (
        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setWithdrawing(true)}>
          {status === 'DRAFT' ? 'Discard' : 'Withdraw'}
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
  const label = offer.status === 'DRAFT' ? 'Discard' : 'Withdraw'
  return (
    <FormDialog
      title={`${label} this offer?`}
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
              toast.success(closeApplication ? 'Offer withdrawn and candidate rejected.' : 'Offer withdrawn.')
              onClose()
            },
          },
        )
      }
    >
      <NoteField label="Reason" required={closeApplication} value={reason} onChange={setReason} />
      <CheckboxField label="Also reject the candidate" checked={closeApplication} onCheckedChange={setCloseApplication} />
    </FormDialog>
  )
}
