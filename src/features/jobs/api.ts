import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { request, requestWithMessage, type Page } from '@/lib/api'
import type { BulkAction, BulkResult, Job, JobAction, JobListItem, JobPayload, JobStats, JobStatus } from './types'

export interface JobListParams {
  keyword: string
  status: JobStatus | null
  page: number
}

const keys = {
  all: ['jobs'] as const,
  list: (params: JobListParams) => ['jobs', 'list', params] as const,
  stats: ['jobs', 'stats'] as const,
  detail: (id: number) => ['jobs', 'detail', id] as const,
}

export const PAGE_SIZE = 6

export function useJobs(params: JobListParams) {
  return useQuery({
    queryKey: keys.list(params),
    queryFn: ({ signal }) =>
      request<Page<JobListItem>>('/jobs', { query: { ...params, size: PAGE_SIZE, sort: 'createdAt,desc' }, signal }),
    placeholderData: keepPreviousData,
  })
}

/** Choices for "which job" pickers: the newest 100 jobs the user may see. */
export function useJobOptions(status?: JobStatus) {
  return useQuery({
    queryKey: ['jobs', 'options', status ?? null],
    queryFn: () => request<Page<JobListItem>>('/jobs', { query: { status, size: 100, sort: 'createdAt,desc' } }),
    select: (page) => page.items,
  })
}

export function useJobStats() {
  return useQuery({ queryKey: keys.stats, queryFn: () => request<JobStats>('/jobs/stats') })
}

export function useJob(id: number) {
  return useQuery({ queryKey: keys.detail(id), queryFn: () => getJob(id) })
}

export function getJob(id: number) {
  return request<Job>(`/jobs/${id}`)
}

/** PUT when `id` is given. `payload.version` must be the version of the job the user opened (409 otherwise). */
export function useSaveJob() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number | null; payload: JobPayload }) =>
      id === null
        ? request<Job>('/jobs', { method: 'POST', body: payload })
        : request<Job>(`/jobs/${id}`, { method: 'PUT', body: payload }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.all }),
  })
}

export function useJobAction() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action, reason }: { id: number; action: JobAction; reason?: string }) =>
      requestWithMessage<Job>(`/jobs/${id}/${action}`, { method: 'POST', body: reason ? { reason } : undefined }),
    // Also after a failure: a refusal usually means that the job changed since the page was loaded.
    onSettled: () => client.invalidateQueries({ queryKey: keys.all }),
  })
}

export function useDeleteJob() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => request<void>(`/jobs/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      client.removeQueries({ queryKey: keys.detail(id) })
      return client.invalidateQueries({ queryKey: keys.all })
    },
  })
}

export function useBulkJobAction() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: { action: BulkAction; jobIds: number[] }) =>
      request<BulkResult>('/jobs/bulk-actions', { method: 'POST', body }),
    onSettled: () => client.invalidateQueries({ queryKey: keys.all }),
  })
}
