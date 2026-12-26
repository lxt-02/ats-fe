import { ArrowLeft, LogOut, Menu, X } from 'lucide-react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { signOut } from '@/features/auth/api'
import { NotificationBell } from '@/features/notifications/notification-bell'
import { humanize } from '@/lib/labels'
import { useSessionUser, type Role, type SessionUser } from '@/lib/session'
import { cn } from '@/lib/utils'
import { ADMIN_NAVIGATION, NAVIGATION } from './navigation'

/** Frame of the internal portal. The backend checks every permission again; this only hides what cannot work. */
export function AppLayout() {
  const user = useSessionUser()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (user.role === 'CANDIDATE') return <NoAccess email={user.email} />

  // The board shows as many columns as fit.
  const wide = location.pathname === '/pipeline'
  return (
    <div className="min-h-dvh">
      <a href="#content" className="sr-only z-50 rounded-md bg-card px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Đến nội dung chính
      </a>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col bg-topbar text-topbar-foreground lg:flex print:hidden">
        <Brand />
        <Navigation role={user.role} />
      </aside>

      <div className="lg:pl-60 print:pl-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-card px-4 sm:px-6 print:hidden">
          <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
            <DialogPrimitive.Trigger asChild>
              <Button variant="ghost" size="icon" aria-label="Mở menu" className="-ml-2 lg:hidden">
                <Menu className="size-5" />
              </Button>
            </DialogPrimitive.Trigger>
            <DialogPrimitive.Portal>
              <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/50" />
              <DialogPrimitive.Content
                aria-describedby={undefined}
                className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-topbar text-topbar-foreground shadow-xl duration-200 data-[state=open]:animate-in data-[state=open]:slide-in-from-left"
              >
                <DialogPrimitive.Title className="sr-only">Menu</DialogPrimitive.Title>
                <Brand />
                <Navigation role={user.role} onNavigate={() => setMenuOpen(false)} />
                <DialogPrimitive.Close aria-label="Đóng menu" className="absolute top-3 right-3 rounded-md p-2 text-slate-300 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white/60">
                  <X className="size-5" />
                </DialogPrimitive.Close>
              </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
          </DialogPrimitive.Root>
          <Link to="/" className="font-semibold lg:hidden">
            ATS
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />
            <AccountMenu user={user} />
          </div>
        </header>
        <main id="content" className={cn('mx-auto px-4 py-6 sm:px-6 sm:py-8', !wide && 'max-w-7xl')}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}

const Brand = () => (
  <Link to="/" className="flex h-14 shrink-0 items-center gap-2.5 px-5 text-lg font-semibold">
    <img src="/favicon.svg" alt="" className="size-7" /> ATS
  </Link>
)

const itemClasses = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex items-center gap-3 rounded-md px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-white/60 [&_svg]:size-4.5 [&_svg]:shrink-0',
    isActive ? 'bg-white/15 font-medium text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white',
  )

function Navigation({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const administering = useLocation().pathname.startsWith('/admin')
  return (
    <nav aria-label="Chính" className="flex-1 overflow-y-auto px-3 pt-2 pb-6">
      {administering ? (
        <>
          <NavLink to="/overview" onClick={onNavigate} className={itemClasses}>
            <ArrowLeft /> Về tuyển dụng
          </NavLink>
          {ADMIN_NAVIGATION.map((section) => (
            <Group key={section.title} title={section.title}>
              {section.pages.map((page) => (
                <NavLink key={page.to} to={page.to} onClick={onNavigate} className={itemClasses}>
                  {page.label}
                </NavLink>
              ))}
            </Group>
          ))}
        </>
      ) : (
        NAVIGATION.map(({ title, items }) => (
          <Group key={title} title={title}>
            {items
              .filter((item) => item.roles.includes(role))
              .map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} onClick={onNavigate} className={itemClasses}>
                  <Icon /> {label}
                </NavLink>
              ))}
          </Group>
        ))
      )}
    </nav>
  )
}

const Group = ({ title, children }: { title: string | null; children: React.ReactNode }) => (
  <div className="grid gap-0.5">
    {title && <h2 className="px-3 pt-5 pb-1 text-xs font-medium text-slate-400">{title}</h2>}
    {children}
  </div>
)

function AccountMenu({ user }: { user: SessionUser }) {
  const initials = user.fullName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Tài khoản" className="flex items-center gap-2.5 rounded-md p-1 text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{initials}</span>
        <span className="hidden pr-1 leading-tight sm:block">
          <span className="block text-sm font-medium">{user.fullName}</span>
          <span className="block text-xs text-muted-foreground">{humanize(user.role)}</span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60">
        <div className="border-b px-2 pt-1 pb-2 text-sm">
          <p className="font-medium">{user.fullName}</p>
          <p className="truncate text-muted-foreground">{user.email}</p>
          <p className="text-xs text-muted-foreground">{humanize(user.role)}</p>
        </div>
        <DropdownMenuItem className="mt-1" onSelect={() => void signOut()}>
          <LogOut /> Đăng xuất
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function NoAccess({ email }: { email: string }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="grid max-w-md justify-items-center gap-4">
        <h1 className="text-xl font-semibold">Tài khoản này chưa được vào trang quản lý</h1>
        <p className="text-sm text-muted-foreground">
          {email} đang là tài khoản ứng viên. Hãy nhờ quản trị viên cấp vai trò nhân viên tuyển dụng, trưởng bộ phận hoặc quản trị viên, rồi đăng nhập lại.
        </p>
        <Button variant="outline" onClick={() => void signOut()}>
          Đăng xuất
        </Button>
      </div>
    </main>
  )
}
