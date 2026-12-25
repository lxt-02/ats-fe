import { useQuery } from '@tanstack/react-query'
import { request, type Page } from '@/lib/api'
import type { Role } from '@/lib/session'

/** Reference data owned by identity-service and the skill catalogue; it rarely changes. */
const FIVE_MINUTES = 5 * 60 * 1000

interface Named {
  id: number
  name: string
}

export interface Person {
  id: number
  fullName: string
  email: string
}

export function useDepartments() {
  return useQuery({
    queryKey: ['departments'],
    queryFn: () => request<Named[]>('/departments', { query: { all: true } }),
    staleTime: FIVE_MINUTES,
  })
}

export function useSkills() {
  return useQuery({
    queryKey: ['skills'],
    queryFn: () => request<Named[]>('/skills'),
    staleTime: FIVE_MINUTES,
  })
}

export function useActiveUsers(role: Role, enabled = true) {
  return useQuery({
    queryKey: ['users', role],
    queryFn: () => request<Page<Person>>('/users', { query: { role, status: 'ACTIVE', size: 100 } }),
    select: (page) => page.items,
    staleTime: FIVE_MINUTES,
    enabled,
  })
}

export function useUser(id: number | null) {
  return useQuery({
    queryKey: ['users', id],
    queryFn: () => request<Person>(`/users/${id}`),
    staleTime: FIVE_MINUTES,
    enabled: id !== null,
  })
}
