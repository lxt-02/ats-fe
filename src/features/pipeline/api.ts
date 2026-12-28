import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { request, type Page } from '@/lib/api'
import type { ApplicationDetail, Board, Interview, NoteType, ScheduleRequest, Stage } from './types'

export function useBoard(jobId: number | null) {
  return useQuery({
    queryKey: ['pipeline', 'board', jobId],
    queryFn: () => request<Board>('/pipeline/board', { query: { jobId } }),
    enabled: jobId !== null,
    // Several recruiters work on the same board.
    refetchInterval: 30_000,
  })
}

export function useApplication(id: number) {
  return useQuery({ queryKey: ['pipeline', 'application', id], queryFn: () => request<ApplicationDetail>(`/applications/${id}`) })
}

export function useInterviews(applicationId: number) {
  return useQuery({
    queryKey: ['pipeline', 'interviews', applicationId],
    queryFn: () => request<Page<Interview>>('/interviews', { query: { applicationId, size: 100 } }),
    select: (page) => page.items,
  })
}

export function useInterviewTemplates(enabled: boolean) {
  return useQuery({
    queryKey: ['interview-templates'],
    queryFn: () => request<{ id: number; name: string }[]>('/interview-templates', { query: { active: true } }),
    enabled,
  })
}

/** One write to the pipeline; boards, applications, candidates and job counts are read again afterwards. */
export function usePipelineMutation<V, R>(mutationFn: (variables: V) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () => Promise.all(['pipeline', 'candidates', 'jobs'].map((key) => client.invalidateQueries({ queryKey: [key] }))),
  })
}

const post = <R>(path: string, body: unknown) => request<R>(path, { method: 'POST', body })

export const useMove = () =>
  usePipelineMutation(({ id, to, note }: { id: number; to: Stage; note?: string }) =>
    post<ApplicationDetail>(`/applications/${id}/move`, { toStatus: to, note }),
  )

export const useReopen = () =>
  usePipelineMutation(({ id, note }: { id: number; note?: string }) => post<ApplicationDetail>(`/applications/${id}/reopen`, { note }))

export const useTransfer = () =>
  usePipelineMutation(({ id, targetJobId, note }: { id: number; targetJobId: number; note?: string }) =>
    post(`/applications/${id}/transfer`, { targetJobId, note }),
  )

export const useHmDecision = () =>
  usePipelineMutation(({ id, ...body }: { id: number; decision: 'APPROVE' | 'REJECT'; teamId?: number; comment?: string }) =>
    post<ApplicationDetail>(`/applications/${id}/hm-decision`, body),
  )

export const useAddNote = () =>
  usePipelineMutation(({ id, type, content }: { id: number; type: NoteType; content: string }) =>
    post(`/applications/${id}/notes`, { type, content }),
  )

export const useSchedule = () => usePipelineMutation((body: ScheduleRequest) => post('/interviews', body))

export const useReschedule = () =>
  usePipelineMutation(({ id, ...body }: { id: number; scheduledAt: string; durationMinutes: number; location?: string }) =>
    request<Interview>(`/interviews/${id}`, { method: 'PUT', body }),
  )

export const useCancelInterview = () =>
  usePipelineMutation(({ id, reason }: { id: number; reason?: string }) => post<Interview>(`/interviews/${id}/cancel`, { reason }))

export const useImportResult = () =>
  usePipelineMutation(({ id, file }: { id: number; file: File }) => {
    const form = new FormData()
    form.set('file', file)
    return post<Interview>(`/interviews/${id}/notes`, form)
  })
