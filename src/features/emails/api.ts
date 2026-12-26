import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { ApiError, request, type Page } from '@/lib/api'
import { useWrite } from '@/lib/use-write'
import type { BatchEmailResult } from '@/features/interviews/api'

/** Shapes of notification-service. */

export const useSendDecisions = () =>
  useWrite(['email-logs'], (body: { applicationIds: number[]; decision: 'REJECTION' | 'PROGRESSION'; message?: string }) =>
    request<BatchEmailResult>('/notifications/decisions', { method: 'POST', body }),
  )

export const useShareProfile = () =>
  useWrite(['email-logs'], (body: { applicationId: number; message?: string }) => request<unknown>('/notifications/hm-profile-share', { method: 'POST', body }))

export type EmailStatus = 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED'

export interface EmailLog {
  id: number
  type: string
  templateVersion: number
  recipient: string | null
  /** Null, like the recipient, once the person's data was erased */
  subject: string | null
  /** Null for emails with one-time links */
  body: string | null
  applicationId: number | null
  status: EmailStatus
  attempts: number
  lastError: string | null
  sentAt: string | null
  createdAt: string
}

export interface EmailLogSearch {
  type: string
  status: string
  recipient: string
  from: string
  to: string
  page: number
}

export function useEmailLogs(search: EmailLogSearch) {
  return useQuery({
    queryKey: ['email-logs', search],
    queryFn: () => request<Page<EmailLog>>('/email-logs', { query: { ...search, size: 20 } }),
    placeholderData: keepPreviousData,
  })
}

export function useApplicationEmails(applicationId: number) {
  return useQuery({
    queryKey: ['email-logs', 'application', applicationId],
    queryFn: () => request<Page<EmailLog>>('/email-logs', { query: { applicationId, size: 50 } }),
    select: (page) => page.items,
    retry: false,
  })
}

export const useRetryEmail = () => useWrite(['email-logs'], (id: number) => request<EmailLog>(`/email-logs/${id}/retry`, { method: 'POST' }))

export interface EmailTemplate {
  type: string
  name: string
  subject: string
  bodyHtml: string
  version: number
  active: boolean
  variables: string[]
  updatedAt: string | null
}

export function useEmailTemplates() {
  return useQuery({ queryKey: ['email-templates'], queryFn: () => request<EmailTemplate[]>('/email-templates') })
}

export const useSaveEmailTemplate = () =>
  useWrite(['email-templates'], ({ type, ...body }: { type: string; name: string; subject: string; bodyHtml: string; active: boolean }) =>
    request<EmailTemplate>(`/email-templates/${type}`, { method: 'PUT', body }),
  )

export const usePreviewEmailTemplate = () =>
  useMutation({
    mutationFn: ({ type, ...body }: { type: string; subject: string; bodyHtml: string }) =>
      request<{ subject: string; bodyHtml: string; bodyText: string }>(`/email-templates/${type}/preview`, { method: 'POST', body }),
  })

/* The hiring manager's answer from an email, without signing in (UC-03.1) */

export interface HmAction {
  applicationCode: string
  candidateName: string | null
  jobTitle: string
  stageName: string
  skills: string[]
  experience: string[]
  expiresAt: string
  usable: boolean
  decision: string | null
}

export function useHmAction(token: string) {
  return useQuery({ queryKey: ['hm-action', token], queryFn: () => request<HmAction>(`/public/hm-actions/${token}`, { anonymous: true }), retry: false })
}

export const useAnswerHmAction = (token: string) =>
  useWrite(['hm-action'], (body: { decision: 'APPROVE' | 'REJECT'; comment?: string }) =>
    request<HmAction>(`/public/hm-actions/${token}`, { method: 'POST', body, anonymous: true }),
  )

/** No answer at all, or none from the service itself: notification-service is not running. */
export const isUnavailable = (error: unknown) => error instanceof ApiError && (error.status === 0 || error.status >= 500)
