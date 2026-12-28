import { useQuery } from '@tanstack/react-query'
import { request, type Page } from '@/lib/api'
import { useWrite } from '@/lib/use-write'

export interface Notification {
  id: number
  type: string
  title: string
  message: string | null
  link: string | null
  applicationId: number | null
  createdAt: string
  read: boolean
}

const KEY = 'notifications'

export function useUnreadCount() {
  return useQuery({
    queryKey: [KEY, 'unread'],
    queryFn: () => request<{ count: number }>('/notifications/unread-count'),
    select: ({ count }) => count,
    refetchInterval: 60_000,
    // The bell is an extra: without notification-service the portal works as before.
    retry: false,
  })
}

export function useNotifications(enabled: boolean) {
  return useQuery({ queryKey: [KEY, 'list'], queryFn: () => request<Page<Notification>>('/notifications', { query: { page: 1, size: 20 } }), enabled, retry: false })
}

export const useMarkRead = () => useWrite([KEY], (id: number) => request<void>(`/notifications/${id}/read`, { method: 'POST' }))
export const useMarkAllRead = () => useWrite([KEY], () => request<void>('/notifications/read-all', { method: 'POST' }))
