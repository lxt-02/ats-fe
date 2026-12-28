import { useMutation, useQuery } from '@tanstack/react-query'
import { startSession, type LoginResponse } from '@/features/auth/api'
import { request, requestWithMessage } from '@/lib/api'

/** Accounts of candidates (UC-01.7 to UC-01.11). Staff sign in with SSO only. */

const post = (path: string, body: unknown) => requestWithMessage<void>(path, { method: 'POST', body, anonymous: true })
const signIn = async (path: string, body: unknown) => startSession(await request<LoginResponse>(path, { method: 'POST', body, anonymous: true }))

export const useRegister = () => useMutation({ mutationFn: (body: { fullName: string; email: string; password: string }) => signIn('/auth/register', body) })
export const usePasswordLogin = () => useMutation({ mutationFn: (body: { email: string; password: string }) => signIn('/auth/login', body) })
export const useForgotPassword = () => useMutation({ mutationFn: (email: string) => post('/auth/password/forgot', { email }) })
export const useResetPassword = () => useMutation({ mutationFn: (body: { token: string; newPassword: string }) => post('/auth/password/reset', body) })
export const useResendVerification = () => useMutation({ mutationFn: () => request<void>('/auth/me/email-verification', { method: 'POST' }) })

/** The link works once, so the page and React StrictMode share one request. */
export function useVerifyEmail(token: string) {
  return useQuery({
    queryKey: ['verify-email', token],
    queryFn: () => post('/auth/email/verify', { token }).then(() => true),
    enabled: !!token,
    retry: false,
    staleTime: Infinity,
    refetchOnReconnect: false,
  })
}

export type CandidateStatus = 'UNDER_REVIEW' | 'INTERVIEWING' | 'OFFERED' | 'HIRED' | 'OFFER_DECLINED' | 'TRANSFERRED' | 'NOT_SELECTED'

export interface MyApplication {
  applicationId: number
  applicationCode: string
  jobId: number
  jobTitle: string
  appliedAt: string
  status: CandidateStatus
}

export function useMyApplications(enabled: boolean) {
  return useQuery({ queryKey: ['my-applications'], queryFn: () => request<MyApplication[]>('/me/applications'), enabled })
}
