import { Bell } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { errorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useMarkAllRead, useMarkRead, useNotifications, useUnreadCount, type Notification } from './api'

/** The backend may give a path or a full address of this portal. */
function targetOf({ link, applicationId }: Notification): string | null {
  if (link) {
    const url = new URL(link, window.location.origin)
    if (url.origin === window.location.origin || link.startsWith('/')) return url.pathname + url.search
  }
  return applicationId === null ? null : `/applications/${applicationId}`
}

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const { data: unread = 0 } = useUnreadCount()
  const { data, error } = useNotifications(open)
  const markRead = useMarkRead()
  const markAll = useMarkAllRead()

  const visit = (item: Notification) => {
    if (!item.read) markRead.mutate(item.id)
    const target = targetOf(item)
    if (target) {
      setOpen(false)
      void navigate(target)
    }
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label={unread > 0 ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'}
        className="relative grid size-9 shrink-0 place-items-center rounded-full outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute top-0 right-0 min-w-4 rounded-full bg-red-600 px-1 text-[10px] leading-4 font-semibold text-white">{unread > 99 ? '99+' : unread}</span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} className="z-50 w-88 max-w-[calc(100vw-2rem)] rounded-md border bg-popover shadow-lg">
          <div className="flex items-center justify-between border-b px-4 py-2">
            <h2 className="text-sm font-semibold">Thông báo</h2>
            <Button size="sm" variant="ghost" disabled={unread === 0} onClick={() => markAll.mutate(undefined)}>
              Đánh dấu đã đọc hết
            </Button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {error ? (
              <p className="p-4 text-sm text-destructive">{errorMessage(error)}</p>
            ) : !data ? (
              <Skeleton className="m-4 h-16" />
            ) : data.items.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">Không có gì mới.</p>
            ) : (
              <ul className="divide-y">
                {data.items.map((item) => (
                  <li key={item.id}>
                    <button type="button" onClick={() => visit(item)} className={cn('grid w-full gap-0.5 px-4 py-3 text-left text-sm hover:bg-accent', !item.read && 'bg-secondary/60')}>
                      <span className={item.read ? undefined : 'font-medium'}>{item.title}</span>
                      {item.message && <span className="text-muted-foreground">{item.message}</span>}
                      <span className="text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
