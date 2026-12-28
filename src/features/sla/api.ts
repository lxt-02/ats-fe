import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Stage } from '@/features/pipeline/types'
import { request, type Page } from '@/lib/api'
import { useWrite } from '@/lib/use-write'

export interface OverdueApplication {
  applicationId: number
  applicationCode: string
  candidateName: string | null
  jobTitle: string
  stage: Stage
  ownerRole: string
  ownerName: string | null
  dueAt: string
  overdue: boolean
  /** Business minutes; negative when late */
  minutesLeft: number
}

export function useOverdueApplications(page: number) {
  return useQuery({
    queryKey: ['pipeline', 'overdue', page],
    queryFn: () => request<Page<OverdueApplication>>('/overdue-applications', { query: { page, size: 20 } }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  })
}

export interface SlaAlert {
  id: number
  applicationId: number
  level: 'WARNING' | 'DUE' | 'ESCALATION'
  message: string
  raisedAt: string
}

export function useSlaAlerts() {
  return useQuery({ queryKey: ['pipeline', 'sla-alerts'], queryFn: () => request<SlaAlert[]>('/overdue-applications/alerts') })
}

export type SlaRole = 'RECRUITER' | 'HIRING_MANAGER' | 'HR_DIRECTOR'

export interface SlaSettings {
  stages: { stage: Stage; limitHours: number; enabled: boolean; owner?: SlaRole; escalationContact: SlaRole }[]
  workingDays: string[]
  workingHours: { start: string; end: string }[]
  /** Date to name */
  holidays: Record<string, string>
}

export function useSlaSettings() {
  return useQuery({ queryKey: ['sla-settings'], queryFn: () => request<SlaSettings>('/stage-time-limits') })
}

export const useSaveSlaSettings = () => useWrite(['sla-settings'], (body: SlaSettings) => request<SlaSettings>('/stage-time-limits', { method: 'PUT', body }))
