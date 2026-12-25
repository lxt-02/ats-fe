import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Stage } from '@/features/pipeline/types'
import { request, type Page } from '@/lib/api'

/** Shapes of core-service's matching module. */

export interface Match {
  score: number
  /** No years of experience are known, so that part counts as 0 until someone enters them. */
  incomplete: boolean
  parts: { type: 'REQUIRED_SKILLS' | 'PREFERRED_SKILLS' | 'EXPERIENCE'; weight: number; points: number }[]
  matchedSkills: string[]
  missingSkills: string[]
  experienceYears: number | null
  minExperienceYears: number
}

export interface RankedApplication {
  applicationId: number
  applicationCode: string
  candidateId: number
  candidateName: string | null
  status: Stage
  /** The CV is still being read; there is no match yet. */
  calculating: boolean
  match: Match | null
}

export interface PastCandidate {
  candidateId: number
  candidateName: string | null
  match: Match
  invitedAt: string | null
  /** Invited to another job in the last 30 days. */
  invitedElsewhereAt: string | null
}

export const RANKED_PAGE_SIZE = 20

export function useRankedApplications(jobId: number, page: number) {
  return useQuery({
    queryKey: ['jobs', 'ranked', jobId, page],
    queryFn: () => request<Page<RankedApplication>>(`/jobs/${jobId}/ranked-applications`, { query: { page, size: RANKED_PAGE_SIZE } }),
    placeholderData: keepPreviousData,
    refetchInterval: ({ state }) => (state.data?.items.some((item) => item.calculating) ? 5000 : false),
  })
}

export function usePastCandidates(jobId: number) {
  return useQuery({ queryKey: ['jobs', 'past-candidates', jobId], queryFn: () => request<PastCandidate[]>(`/jobs/${jobId}/past-candidates`) })
}

export function useInvitePastCandidates(jobId: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: { candidateIds: number[]; confirmed: boolean }) =>
      request<{ invited: number }>(`/jobs/${jobId}/past-candidates/invitations`, { method: 'POST', body }),
    onSettled: () => client.invalidateQueries({ queryKey: ['jobs', 'past-candidates', jobId] }),
  })
}
