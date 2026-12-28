import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Currency } from '@/features/jobs/types'
import { usePipelineMutation } from '@/features/pipeline/api'
import { request, requestWithMessage } from '@/lib/api'

/** Shapes of core-service's offer module. */

export type OfferStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'SENT' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'WITHDRAWN'
export type ApproverRole = 'HIRING_MANAGER' | 'HR_DIRECTOR'

export interface SalaryRange {
  min: number | null
  max: number | null
  currency: Currency | null
}

export interface Approval {
  /** A rejected offer can be submitted again: steps of earlier submissions have a lower number. */
  submission: number
  level: number
  role: ApproverRole
  approver: string
  reason: string
  requestedAt: string | null
  decision: string | null
  comment: string | null
  decidedAt: string | null
}

export interface OfferTerms {
  baseSalary: number | null
  currency: Currency | null
  startDate: string | null
  validityDays: number | null
  candidateNotes: string | null
  internalNotes: string | null
}

export interface Offer extends OfferTerms {
  id: number
  applicationId: number
  jobId: number
  jobTitle: string
  candidateName: string | null
  team: { id: number; name: string | null } | null
  versionNo: number
  status: OfferStatus
  jobSalary: SalaryRange | null
  approvals: Approval[]
  sentAt: string | null
  expiresAt: string | null
  closeReason: string | null
  /** Send it back unchanged when saving an edit. */
  version: number
}

export interface OfferForm {
  team: Offer['team']
  currency: Currency
  validityDays: number
  jobSalary: SalaryRange | null
}

export interface RequiredApproval {
  level: number
  role: ApproverRole
  reason: string
}

export interface PublicOffer {
  candidateName: string | null
  jobTitle: string
  team: string | null
  baseSalary: number
  currency: Currency
  startDate: string
  expiresAt: string
  notes: string | null
  answer: 'ACCEPTED' | 'DECLINED' | null
}

/** Newest version first. */
export function useOffers(applicationId: number, enabled: boolean) {
  return useQuery({
    queryKey: ['pipeline', 'offers', applicationId],
    queryFn: () => request<Offer[]>(`/applications/${applicationId}/offers`),
    enabled,
  })
}

export function useOfferForm(applicationId: number) {
  return useQuery({
    queryKey: ['pipeline', 'offer-form', applicationId],
    queryFn: () => request<OfferForm>(`/applications/${applicationId}/offers/form`),
  })
}

export function useRequiredApprovals(applicationId: number, baseSalary: number | null, currency: Currency) {
  return useQuery({
    queryKey: ['pipeline', 'offer-approvals', applicationId, baseSalary, currency],
    queryFn: () => request<RequiredApproval[]>(`/applications/${applicationId}/offers/required-approvals`, { method: 'POST', body: { baseSalary, currency } }),
    enabled: baseSalary !== null,
  })
}

export function usePendingApprovals() {
  return useQuery({ queryKey: ['pipeline', 'offers', 'pending'], queryFn: () => request<Offer[]>('/offers/pending-approvals') })
}

export const useSaveOffer = () =>
  usePipelineMutation(({ applicationId, offer, terms }: { applicationId: number; offer: Offer | null; terms: OfferTerms }) =>
    offer
      ? request<Offer>(`/offers/${offer.id}`, { method: 'PUT', body: { ...terms, version: offer.version } })
      : request<Offer>(`/applications/${applicationId}/offers`, { method: 'POST', body: terms }),
  )

export const useOfferAction = () =>
  usePipelineMutation(({ id, action }: { id: number; action: 'submit' | 'send' | 'revise' }) =>
    requestWithMessage<Offer>(`/offers/${id}/${action}`, { method: 'POST' }),
  )

export const useWithdrawOffer = () =>
  usePipelineMutation(({ id, ...body }: { id: number; reason?: string; closeApplication: boolean }) =>
    request<Offer>(`/offers/${id}/withdraw`, { method: 'POST', body }),
  )

export const useDecideOffer = () =>
  usePipelineMutation(({ id, token, ...body }: { id: number; token?: string; decision: 'APPROVE' | 'REJECT'; comment?: string }) =>
    token
      ? request<unknown>(`/public/offer-approvals/${token}`, { method: 'POST', body, anonymous: true })
      : request<unknown>(`/offers/${id}/decision`, { method: 'POST', body }),
  )

export function useOfferToApprove(token: string) {
  return useQuery({ queryKey: ['offer-approval', token], queryFn: () => request<Offer>(`/public/offer-approvals/${token}`, { anonymous: true }), retry: false })
}

export function usePublicOffer(token: string) {
  return useQuery({ queryKey: ['public-offer', token], queryFn: () => request<PublicOffer>(`/public/offers/${token}`, { anonymous: true }), retry: false })
}

export function useAnswerOffer(token: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: { accepted: boolean; reason?: string }) => request<PublicOffer>(`/public/offers/${token}`, { method: 'POST', body, anonymous: true }),
    onSuccess: (offer) => client.setQueryData(['public-offer', token], offer),
  })
}
