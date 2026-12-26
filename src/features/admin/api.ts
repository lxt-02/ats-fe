import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Currency } from '@/features/jobs/types'
import type { Stage } from '@/features/pipeline/types'
import { request, type Page } from '@/lib/api'
import type { Role } from '@/lib/session'
import { useWrite } from '@/lib/use-write'

/* Users and departments (identity-service) */

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'LOCKED'

export interface PortalUser {
  id: number
  departmentId: number | null
  fullName: string
  email: string
  phone: string | null
  role: Role
  authProvider: string
  status: UserStatus
}

export function useUsers(search: { keyword: string; role: string; status: string; page: number }) {
  return useQuery({
    queryKey: ['users', 'list', search],
    queryFn: () => request<Page<PortalUser>>('/users', { query: { ...search, size: 20 } }),
    placeholderData: keepPreviousData,
  })
}

export interface UserValues {
  fullName: string
  phone: string | null
  departmentId: number | null
  role: Role
  status: UserStatus
}

/** Profile, role and status have an endpoint each; only what changed is sent. */
export const useSaveUser = () =>
  useWrite(['users'], async ({ user, email, values }: { user: PortalUser | null; email: string; values: UserValues }) => {
    const { role, status, ...profile } = values
    if (!user) {
      await request('/users/local', { method: 'POST', body: { ...profile, email, role } })
      return
    }
    if (profile.fullName !== user.fullName || profile.phone !== user.phone || profile.departmentId !== user.departmentId) {
      await request(`/users/${user.id}/profile`, { method: 'PUT', body: profile })
    }
    if (role !== user.role) await request(`/users/${user.id}/role`, { method: 'PATCH', body: { role } })
    if (status !== user.status) await request(`/users/${user.id}/status`, { method: 'PATCH', body: { status } })
  })

export interface Department {
  id: number
  parentId: number | null
  name: string
  description: string | null
}

export function useDepartmentList() {
  return useQuery({ queryKey: ['departments', 'list'], queryFn: () => request<Department[]>('/departments', { query: { all: true } }) })
}

export const useSaveDepartment = () =>
  useWrite(['departments'], ({ id, ...body }: { id: number | null; name: string; description: string | null; parentId: number | null }) =>
    request<Department>(id === null ? '/departments' : `/departments/${id}`, { method: id === null ? 'POST' : 'PUT', body }),
  )

export const useDeleteDepartment = () => useWrite(['departments'], (id: number) => request<void>(`/departments/${id}`, { method: 'DELETE' }))

/* Skills, pipeline stages and interview templates (core-service) */

export interface SkillDetail {
  id: number
  name: string
  category: string | null
  alternativeNames: string[]
}

export function useSkillList() {
  return useQuery({ queryKey: ['skills', 'list'], queryFn: () => request<SkillDetail[]>('/skills') })
}

export const useSaveSkill = () =>
  useWrite(['skills'], async ({ skill, name, category, names }: { skill: SkillDetail | null; name: string; category: string | null; names: string[] }) => {
    const { id } = skill ?? (await request<SkillDetail>('/skills', { method: 'POST', body: { name, category } }))
    if (skill || names.length > 0) await request(`/skills/${id}/alternative-names`, { method: 'PUT', body: { names } })
  })

export interface StageColumn {
  id: number
  status: Stage
  name: string
  order: number
  color: string
}

export function useStageColumns() {
  return useQuery({ queryKey: ['pipeline', 'stages'], queryFn: () => request<StageColumn[]>('/pipeline/stages') })
}

export const useSaveStage = () =>
  useWrite(['pipeline'], ({ id, name, order, color }: StageColumn) => request<StageColumn>(`/pipeline/stages/${id}`, { method: 'PUT', body: { name, order, color } }))

export interface InterviewTemplate {
  id: number
  name: string
  fileName: string
  sizeBytes: number
  active: boolean
  createdAt: string
}

export function useTemplateList() {
  return useQuery({ queryKey: ['interview-templates', 'list'], queryFn: () => request<InterviewTemplate[]>('/interview-templates') })
}

export const useUploadTemplate = () =>
  useWrite(['interview-templates'], ({ file, name }: { file: File; name: string }) => {
    const body = new FormData()
    body.set('file', file)
    if (name) body.set('name', name)
    return request<InterviewTemplate>('/interview-templates', { method: 'POST', body })
  })

export const useUpdateTemplate = () =>
  useWrite(['interview-templates'], ({ id, name, active }: Pick<InterviewTemplate, 'id' | 'name' | 'active'>) =>
    request<InterviewTemplate>(`/interview-templates/${id}`, { method: 'PUT', body: { name, active } }),
  )

/* Offer approval policy (UC-04.7) */

export interface OfferPolicy {
  hrDirectorEmail: string | null
  defaultValidityDays: number
  /** Monthly salary per currency */
  limits: Partial<Record<Currency, number>>
}

export function useOfferPolicy() {
  return useQuery({ queryKey: ['offer-policy'], queryFn: () => request<OfferPolicy>('/offer-policy') })
}

export const useSaveOfferPolicy = () => useWrite(['offer-policy'], (body: OfferPolicy) => request<OfferPolicy>('/offer-policy', { method: 'PUT', body }))

/* Single sign-on (UC-04.1) */

export type SsoProvider = 'AZURE_AD' | 'GOOGLE' | 'KEYCLOAK'

export interface SsoConfiguration {
  id: number
  providerType: SsoProvider
  clientId: string
  /** Name of the environment variable that holds the secret, never the secret itself */
  clientSecretRef: string | null
  issuerUri: string
  redirectUri: string | null
  scopes: string[]
  active: boolean
}

export function useSsoConfigurations() {
  return useQuery({ queryKey: ['sso', 'configurations'], queryFn: () => request<SsoConfiguration[]>('/sso-configurations') })
}

/** The backend tries to reach the provider before it saves, so this can take a few seconds. */
export const useSaveSso = () =>
  useWrite(['sso'], ({ id, providerType, ...body }: Omit<SsoConfiguration, 'id' | 'active'> & { id?: number }) =>
    id === undefined
      ? request<SsoConfiguration>('/sso-configurations', { method: 'POST', body: { ...body, providerType } })
      : request<SsoConfiguration>(`/sso-configurations/${id}`, { method: 'PUT', body }),
  )

export const useSwitchSso = () =>
  useWrite(['sso'], ({ id, active }: { id: number; active: boolean }) => request<SsoConfiguration>(`/sso-configurations/${id}/status`, { method: 'PATCH', body: { active } }))

export const useRemoveSso = () => useWrite(['sso'], (id: number) => request<void>(`/sso-configurations/${id}`, { method: 'DELETE' }))

/* Audit log */

export function usePeople() {
  return useQuery({ queryKey: ['users', 'people'], queryFn: () => request<Page<PortalUser>>('/users', { query: { size: 100 } }), select: (page) => page.items })
}

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'ACCESS_DENIED'

export interface AuditEntry {
  id: number
  entityType: string
  entityId: number | null
  action: AuditAction
  changes: { field: string; oldValue: unknown; newValue: unknown }[]
  userId: number | null
  userName: string | null
  ipAddress: string | null
  occurredAt: string
}

export function useAuditLog(search: { entityType: string; entityId: string; action: string; userId: string; from: string; to: string; page: number }) {
  return useQuery({
    queryKey: ['audit-log', search],
    queryFn: () => request<Page<AuditEntry>>('/audit-logs', { query: { ...search, size: 20 } }),
    placeholderData: keepPreviousData,
  })
}

/* Events that could not be processed (UC-04.10) */

export interface FailedEvent {
  id: number
  eventType: string
  consumer: string
  attempts: number
  lastError: string | null
  failedAt: string
}

export function useFailedEvents(page: number) {
  return useQuery({
    queryKey: ['failed-events', page],
    queryFn: () => request<Page<FailedEvent>>('/failed-events', { query: { page, size: 20 } }),
    placeholderData: keepPreviousData,
  })
}

export const useReplayEvents = () => useWrite(['failed-events'], (ids: number[]) => request<unknown>('/failed-events/replay', { method: 'POST', body: { ids } }))
export const useDismissEvent = () =>
  useWrite(['failed-events'], ({ id, reason }: { id: number; reason: string }) => request<unknown>(`/failed-events/${id}/dismiss`, { method: 'POST', body: { reason } }))
