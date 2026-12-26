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
      <h1 className="text-2xl font-semibold tracking-tight">Duyệt thư mời nhận việc</h1>
      {offers ? (
        offers.length > 0 ? (
          offers.map((offer) => (
            <article key={offer.id} className="grid grid-cols-1 gap-4 rounded-xl border bg-card p-6 shadow-xs">
              <header className="grid gap-1">
                <h2 className="font-semibold">
                  <Link to={`/applications/${offer.applicationId}`} className="hover:underline">
                    {offer.candidateName ?? 'Ứng viên chưa có tên'}
                  </Link>
                </h2>
                <p className="text-sm text-muted-foreground">
                  {offer.jobTitle} · Phiên bản {offer.versionNo}
                </p>
              </header>
              <OfferFacts offer={offer} />
              <div className="flex flex-wrap gap-2">
                <DecideOffer offer={offer} />
              </div>
            </article>
          ))
        ) : (
          <EmptyState icon={FileCheck} title="Không có thư mời nào chờ bạn duyệt">
            Thư mời của các tin bạn phụ trách sẽ hiện ở đây khi nhân viên tuyển dụng gửi duyệt.
          </EmptyState>
        )
      ) : error ? (
        <ErrorState title="Không tải được danh sách thư mời" error={error} onRetry={refetch} />
      ) : (
        <Skeleton className="h-60" />
      )}
    </div>
  )
}
