import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Interview, Round, Stage } from '@/features/pipeline/types'
import { request, type Page } from '@/lib/api'
import { useWrite } from '@/lib/use-write'

export const ROUNDS: Record<Round, string> = { TECHNICAL: 'Technical', HIRING_MANAGER: 'Hiring manager' }

export interface InterviewItem extends Interview {
  applicationCode: string
  jobId: number
  jobTitle: string
  candidateId: number
  candidateName: string | null
}

export interface InterviewSearch {
  jobId: string
  round: string
  status: string
  result: string
  from: string
  to: string
  sort: string
  page: number
}

export function useInterviewList(search: InterviewSearch) {
  return useQuery({
    queryKey: ['pipeline', 'interview-list', search],
    queryFn: () => request<Page<InterviewItem>>('/interviews', { query: { ...search, size: 20 } }),
    placeholderData: keepPreviousData,
  })
}

export interface BatchEmailResult {
  queued: number
  skipped: { id: number; reason: string }[]
}

/** What is told after a batch: how many are sent, and why some are not. */
export const batchSummary = ({ queued, skipped }: BatchEmailResult) =>
  `${queued} ${queued === 1 ? 'email is' : 'emails are'} being sent.${skipped.length > 0 ? ` Skipped ${skipped.length}: ${[...new Set(skipped.map((item) => item.reason))].join('; ')}` : ''}`

export const useSendInterviewResults = () =>
  useWrite(['email-logs'], (interviewIds: number[]) =>
    request<BatchEmailResult>('/notifications/interview-results', { method: 'POST', body: { interviewIds } }),
  )

export interface Assignment {
  applicationId: number
  code: string
  jobId: number
  jobTitle: string
  candidateId: number
  candidateName: string | null
  status: Stage
  team: { id: number; name: string | null } | null
  approvedBy: number | null
  approvedAt: string | null
  comment: string | null
}

export function useAssignments(jobId: string) {
  return useQuery({ queryKey: ['pipeline', 'assignments', jobId], queryFn: () => request<Assignment[]>('/applications/assignments', { query: { jobId } }) })
}

/* Slots that candidates choose from (UC-02.21, UC-01.13) */

export interface SlotPlan {
  jobId: number
  round: Round
  interviewerEmail?: string
  from: string
  to: string
  dailyStart: string
  dailyEnd: string
  slotMinutes: number
  breakMinutes: number
}

export interface SlotPreview {
  startsAt: string
  endsAt: string
  available: boolean
  selected: boolean
  note: string | null
}

export interface Slot {
  id: number
  round: Round
  interviewerName: string
  startsAt: string
  endsAt: string
  location: string | null
  status: string
  interviewId: number | null
}

export interface Invitation {
  id: number
  applicationId: number
  candidateName: string | null
  round: Round
  state: 'WAITING' | 'BOOKED' | 'EXPIRED' | 'UNSUITABLE'
  expiresAt: string
  rescheduled: boolean
  invitedAt: string
}

const SLOTS = ['pipeline']

export function useSlots(jobId: string, round: Round) {
  return useQuery({
    queryKey: ['pipeline', 'slots', jobId, round],
    queryFn: () => request<Slot[]>('/interview-slots', { query: { jobId, round } }),
    enabled: !!jobId,
  })
}

export function useInvitations(jobId: string, round: Round) {
  return useQuery({
    queryKey: ['pipeline', 'invitations', jobId, round],
    queryFn: () => request<Invitation[]>('/interview-invitations', { query: { jobId, round } }),
    enabled: !!jobId,
  })
}

export const usePreviewSlots = () => useMutation({ mutationFn: (plan: SlotPlan) => request<SlotPreview[]>('/interview-slots/preview', { method: 'POST', body: plan }) })

export const usePublishSlots = () =>
  useWrite(SLOTS, (body: { jobId: number; round: Round; interviewerName?: string; interviewerEmail?: string; location: string; slotMinutes: number; startTimes: string[] }) =>
    request<Slot[]>('/interview-slots', { method: 'POST', body }),
  )

export const useCancelSlot = () => useWrite(SLOTS, (id: number) => request<void>(`/interview-slots/${id}/cancel`, { method: 'POST' }))

export const useInvite = () =>
  useWrite(SLOTS, (body: { jobId: number; round: Round; applicationIds: number[] }) =>
    request<{ openSlots: number; warning: string | null }>('/interview-invitations', { method: 'POST', body }),
  )

export interface Booking {
  jobTitle: string
  round: Round
  validUntil: string | null
  interview: { startsAt: string; endsAt: string; location: string | null; interviewerName: string } | null
  canReschedule: boolean
  slots: { id: number; startsAt: string; endsAt: string }[]
}

export function useBooking(token: string) {
  return useQuery({ queryKey: ['booking', token], queryFn: () => request<Booking>(`/public/interview-bookings/${token}`, { anonymous: true }), retry: false })
}

export function useBook(token: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (slotId: number) => request<Booking>(`/public/interview-bookings/${token}`, { method: 'POST', body: { slotId }, anonymous: true }),
    onSuccess: (booking) => client.setQueryData(['booking', token], booking),
    // The time may just have been taken: show what is left.
    onError: () => client.invalidateQueries({ queryKey: ['booking', token] }),
  })
}

export const useNoneSuitable = (token: string) =>
  useMutation({ mutationFn: () => request<void>(`/public/interview-bookings/${token}/none-suitable`, { method: 'POST', anonymous: true }) })
