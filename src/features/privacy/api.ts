import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { request, requestWithMessage, type Page } from '@/lib/api'
import { useWrite } from '@/lib/use-write'

/* The candidate's own page, reached by a link in an email (UC-01.14) */

export const useRequestDataLink = () =>
  useMutation({ mutationFn: (email: string) => requestWithMessage<void>('/public/personal-data/links', { method: 'POST', body: { email }, anonymous: true }) })

export function usePersonalData(token: string) {
  return useQuery({
    queryKey: ['personal-data', token],
    queryFn: () => request<{ inTalentPool: boolean; linkExpiresAt: string }>(`/public/personal-data/${token}`, { anonymous: true }),
    retry: false,
    refetchOnWindowFocus: false,
  })
}

export const usePersonalDataAction = (token: string) =>
  useMutation({ mutationFn: (action: 'withdraw-talent-pool' | 'erase') => requestWithMessage<unknown>(`/public/personal-data/${token}/${action}`, { method: 'POST', anonymous: true }) })

/* Administration (UC-04.9) */

export interface PrivacyRequest {
  id: number
  type: 'EXPORT' | 'ERASURE' | 'WITHDRAWAL' | 'RETENTION'
  status: 'IN_PROGRESS' | 'WAITING_FOR_ADMIN' | 'COMPLETED' | 'CLOSED' | 'REFUSED'
  /** Removed when the request is finished */
  email: string | null
  services: Record<string, 'PENDING' | 'DONE'>
  createdAt: string
  dueAt: string | null
  finishedAt: string | null
  refusalReason: string | null
}

const KEYS = ['privacy']

export function usePrivacyRequests(all: boolean, page: number) {
  return useQuery({
    queryKey: ['privacy', 'requests', all, page],
    queryFn: () => request<Page<PrivacyRequest>>('/privacy/requests', { query: { all, page, size: 20 } }),
    placeholderData: keepPreviousData,
  })
}

export const useHandleRequest = () =>
  useWrite(KEYS, ({ id, action, reason }: { id: number; action: 'retry' | 'close' | 'refuse'; reason?: string }) =>
    request<PrivacyRequest>(`/privacy/requests/${id}/${action}`, { method: 'POST', body: action === 'refuse' ? { reason } : undefined }),
  )

export interface PrivacySettings {
  daysWithoutConsent: number
  talentPoolMonths: number
  requestDueDays: number
}

export function usePrivacySettings() {
  return useQuery({ queryKey: ['privacy', 'settings'], queryFn: () => request<PrivacySettings>('/privacy/settings') })
}

export const useSavePrivacySettings = () => useWrite(KEYS, (body: PrivacySettings) => request<PrivacySettings>('/privacy/settings', { method: 'PUT', body }))

export interface PrivacyNotice {
  version: string
  content: string
  publishedAt: string
}

export function usePrivacyNotices() {
  return useQuery({ queryKey: ['privacy', 'notices'], queryFn: () => request<PrivacyNotice[]>('/privacy/notices') })
}

export const usePublishNotice = () =>
  useWrite(['privacy', 'careers'], (body: { version: string; content: string }) => request<PrivacyNotice>('/privacy/notices', { method: 'POST', body }))
