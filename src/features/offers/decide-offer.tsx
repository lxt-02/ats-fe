import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { FormDialog, NoteField } from '@/features/pipeline/form-dialog'
import { useDecideOffer, type Offer } from './api'

interface DecideOfferProps {
  offer: Offer
  /** From an email link: decides without signing in. */
  token?: string
  onDecided?: () => void
}

/** UC-03.8: only shown to the approver whose turn it is. */
export function DecideOffer({ offer, token, onDecided }: DecideOfferProps) {
  const [dialog, setDialog] = useState<'APPROVE' | 'REJECT' | null>(null)
  const [comment, setComment] = useState('')
  const decide = useDecideOffer()
  const rejecting = dialog === 'REJECT'
  const close = () => {
    setDialog(null)
    decide.reset()
  }
  return (
    <>
      <Button size="sm" variant="success" onClick={() => setDialog('APPROVE')}>
        Approve offer
      </Button>
      <Button size="sm" variant="outline" className="text-destructive" onClick={() => setDialog('REJECT')}>
        Reject offer
      </Button>
      {dialog && (
        <FormDialog
          title={`${rejecting ? 'Reject' : 'Approve'} the offer for ${offer.candidateName ?? 'this candidate'}?`}
          description={rejecting ? 'The offer goes back to the recruiter as a draft.' : undefined}
          submitLabel={rejecting ? 'Reject' : 'Approve'}
          destructive={rejecting}
          disabled={rejecting && !comment.trim()}
          pending={decide.isPending}
          error={decide.error}
          onClose={close}
          onSubmit={() =>
            decide.mutate(
              { id: offer.id, token, decision: dialog, comment: comment.trim() || undefined },
              {
                onSuccess: () => {
                  toast.success(rejecting ? 'Offer rejected.' : 'Offer approved.')
                  close()
                  onDecided?.()
                },
              },
            )
          }
        >
          <NoteField label={rejecting ? 'Reason' : 'Comment'} required={rejecting} value={comment} onChange={setComment} />
        </FormDialog>
      )}
    </>
  )
}
