import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { EmploymentType } from '@/features/jobs/types'
import { request, requestWithMessage, type Page } from '@/lib/api'

interface Department {
  id: number
  name: string | null
}

export interface CareerJobItem {
  id: number
  title: string
  department: Department | null
  location: string | null
  employmentType: EmploymentType | null
  excerpt: string | null
  skills: string[]
  deadline: string | null
  publishedAt: string
}

export interface CareerJob extends Omit<CareerJobItem, 'excerpt'> {
  description: string | null
  salaryMin: number | null
  salaryMax: number | null
  salaryCurrency: string | null
  deadlineApproaching: boolean
  acceptingApplications: boolean
}

export interface CareerSearch {
  keyword: string
  departmentId: string
  location: string
  employmentType: string
  sort: string
}

export function useCareerJobs(search: CareerSearch) {
  return useInfiniteQuery({
    queryKey: ['careers', 'list', search],
    queryFn: ({ pageParam }) =>
      request<Page<CareerJobItem>>('/public/jobs', { query: { ...search, page: pageParam, size: 6 }, anonymous: true }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  })
}

export function useCareerFilters() {
  return useQuery({
    queryKey: ['careers', 'filters'],
    queryFn: () =>
      request<{ departments: Department[]; locations: string[]; employmentTypes: EmploymentType[] }>('/public/jobs/filters', { anonymous: true }),
  })
}

export function useCareerJob(id: number) {
  return useQuery({
    queryKey: ['careers', 'job', id],
    queryFn: () => request<CareerJob>(`/public/jobs/${id}`, { anonymous: true }),
  })
}

export function usePrivacyNotice() {
  return useQuery({
    queryKey: ['careers', 'privacy-notice'],
    queryFn: () => request<{ version: string; content: string }>('/public/privacy-notice', { anonymous: true }),
  })
}

export function useApply(jobId: number) {
  return useMutation({
    mutationFn: (form: FormData) =>
      request<{ applicationCode: string }>(`/public/jobs/${jobId}/applications`, { method: 'POST', body: form, anonymous: true }),
  })
}

/* Emails about new jobs */

export interface JobAlert {
  email: string
  keyword: string | null
  departmentName: string | null
  location: string | null
  /** False until the address is confirmed */
  active: boolean
}

export function useCreateJobAlert() {
  return useMutation({
    mutationFn: (body: { email: string; keyword: string | null; departmentId: number | null; location: string | null }) =>
      requestWithMessage<void>('/public/job-alerts', { method: 'POST', body, anonymous: true }),
  })
}

export function useJobAlert(token: string) {
  return useQuery({
    queryKey: ['job-alert', token],
    queryFn: () => request<JobAlert>(`/public/job-alerts/${encodeURIComponent(token)}`, { anonymous: true }),
  })
}

export function useConfirmJobAlert(token: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => request<void>(`/public/job-alerts/${encodeURIComponent(token)}/confirm`, { method: 'POST', anonymous: true }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['job-alert', token] }),
  })
}

export function useStopJobAlert(token: string) {
  return useMutation({ mutationFn: () => request<void>(`/public/job-alerts/${encodeURIComponent(token)}`, { method: 'DELETE', anonymous: true }) })
}

/** "engineer, Engineering, Hanoi", or null for every new job */
export const describeAlert = ({ keyword, departmentName, location }: Pick<JobAlert, 'keyword' | 'departmentName' | 'location'>) =>
  [keyword && `“${keyword}”`, departmentName, location].filter(Boolean).join(', ') || null
