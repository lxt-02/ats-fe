import { FileCheck } from 'lucide-react'
import { Link } from 'react-router'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/state'
import { usePendingApprovals } from './api'
import { DecideOffer } from './decide-offer'
import { OfferFacts } from './offer-details'

/** UC-03.8: offers waiting for the signed-in hiring manager */
export function OfferApprovalsPage() {
  const { data: offers, error, refetch } = usePendingApprovals()
  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Offer approvals</h1>
      {offers ? (
        offers.length > 0 ? (
          offers.map((offer) => (
            <article key={offer.id} className="grid grid-cols-1 gap-4 rounded-xl border bg-card p-6 shadow-xs">
              <header className="grid gap-1">
                <h2 className="font-semibold">
                  <Link to={`/applications/${offer.applicationId}`} className="hover:underline">
                    {offer.candidateName ?? 'Unnamed candidate'}
                  </Link>
                </h2>
                <p className="text-sm text-muted-foreground">
                  {offer.jobTitle} · Version {offer.versionNo}
                </p>
              </header>
              <OfferFacts offer={offer} />
              <div className="flex flex-wrap gap-2">
                <DecideOffer offer={offer} />
              </div>
            </article>
          ))
        ) : (
          <EmptyState icon={FileCheck} title="No offers are waiting for you">
            Offers of your jobs appear here when a recruiter submits them.
          </EmptyState>
        )
      ) : error ? (
        <ErrorState title="The offers could not be loaded" error={error} onRetry={refetch} />
      ) : (
        <Skeleton className="h-60" />
      )}
    </div>
  )
}
