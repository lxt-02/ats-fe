import { useState } from 'react'
import { useParams } from 'react-router'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/state'
import { useOfferToApprove } from './api'
import { DecideOffer } from './decide-offer'
import { OfferFacts } from './offer-details'

/** UC-03.8 for an approver without an account: the link in the email allows one decision. */
export function OfferApprovalLinkPage() {
  const token = useParams().token!
  const [decided, setDecided] = useState(false)
  const { data: offer, error } = useOfferToApprove(token)
  if (decided) {
    return (
      <p role="status" className="mx-auto my-16 max-w-md px-4 text-center font-medium">
        Thank you, your decision has been recorded.
      </p>
    )
  }
  if (error) return <ErrorState title="This offer could not be opened" error={error} />
  if (!offer) return <Skeleton className="mx-auto my-10 h-96 max-w-2xl" />
  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-6 px-4 py-10 sm:px-6">
      <header className="grid gap-1">
        <h1 className="text-[28px] font-bold tracking-tight text-balance">Offer for {offer.candidateName ?? 'a candidate'}</h1>
        <p className="text-muted-foreground">{offer.jobTitle}</p>
      </header>
      <section className="grid gap-5 rounded-xl border bg-card p-6 shadow-xs">
        <OfferFacts offer={offer} />
      </section>
      <div className="flex flex-wrap gap-3">
        <DecideOffer offer={offer} token={token} onDecided={() => setDecided(true)} />
      </div>
    </div>
  )
}
