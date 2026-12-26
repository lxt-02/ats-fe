import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { request } from '@/lib/api'
import { useWrite } from '@/lib/use-write'

export interface ReportFilter {
  jobId: string
  departmentId: string
  from: string
  to: string
}

export interface PipelineReport {
  totalApplications: number
  funnel: { stage: string; label: string; count: number; percentOfApplications: number | null }[]
  conversions: { key: string; label: string; from: number; to: number; rate: number | null }[]
  outcomes: Record<string, number>
  averageDaysToHire: number | null
  /** VND */
  totalCost: number
  /** Null when nobody was hired */
  costPerHire: number | null
  teamAssignments: { departmentId: number; name: string | null; candidates: number }[]
}

export type GroupBy = 'SOURCE' | 'MEDIUM' | 'CAMPAIGN'

export interface SourceRow {
  source: string
  applications: number
  cvPassed: number
  interviewed: number
  offered: number
  hired: number
  cvPassRate: number | null
  hireRate: number | null
  /** Costs are only known by source, not by medium or campaign. */
  cost: number | null
  costPerHire: number | null
}

export function usePipelineReport(filter: ReportFilter) {
  return useQuery({ queryKey: ['reports', 'pipeline', filter], queryFn: () => request<PipelineReport>('/reports/pipeline', { query: { ...filter } }), placeholderData: keepPreviousData })
}

export function useSourceReport(filter: ReportFilter, groupBy: GroupBy) {
  return useQuery({
    queryKey: ['reports', 'sources', filter, groupBy],
    queryFn: () => request<{ rows: SourceRow[] }>('/reports/sources', { query: { ...filter, groupBy } }),
    placeholderData: keepPreviousData,
  })
}

/* Costs, the base of the cost per hire */

export interface RecruitmentCost {
  id: number
  date: string
  /** VND */
  amount: number
  source: string | null
  jobId: number | null
  jobTitle: string | null
  description: string | null
}

export function useCosts(period: { from: string; to: string }) {
  return useQuery({ queryKey: ['costs', period], queryFn: () => request<RecruitmentCost[]>('/recruitment-costs', { query: { ...period } }), placeholderData: keepPreviousData })
}

export const useSaveCost = () =>
  useWrite(['costs', 'reports'], ({ id, ...body }: Omit<RecruitmentCost, 'id' | 'jobTitle'> & { id?: number }) =>
    id === undefined ? request('/recruitment-costs', { method: 'POST', body }) : request(`/recruitment-costs/${id}`, { method: 'PUT', body }),
  )

export const useDeleteCost = () => useWrite(['costs', 'reports'], (id: number) => request<void>(`/recruitment-costs/${id}`, { method: 'DELETE' }))
