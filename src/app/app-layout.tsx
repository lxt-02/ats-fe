import { LogOut } from 'lucide-react'
import { Navigate, NavLink, Outlet, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { signOut } from '@/features/auth/api'
import { NotificationBell } from '@/features/notifications/notification-bell'
import { humanize } from '@/lib/format'
import { useSessionUser, type Role } from '@/lib/session'
import { cn } from '@/lib/utils'

/** Add the next screens here; `roles` follows the SRS screen authorization table. */
const NAVIGATION: { to: string; label: string; roles: Role[] }[] = [
  { to: '/jobs', label: 'Job Management', roles: ['ADMIN', 'RECRUITER', 'HIRING_MANAGER'] },
  { to: '/candidates', label: 'Candidates', roles: ['ADMIN', 'RECRUITER'] },
  { to: '/applications', label: 'Applications', roles: ['ADMIN', 'RECRUITER', 'HIRING_MANAGER'] },
  { to: '/pipeline', label: 'Pipeline', roles: ['ADMIN', 'RECRUITER', 'HIRING_MANAGER'] },
  { to: '/offer-approvals', label: 'Offer approvals', roles: ['HIRING_MANAGER'] },
  { to: '/interviews', label: 'Interviews', roles: ['ADMIN', 'RECRUITER', 'HIRING_MANAGER'] },
  { to: '/overdue', label: 'Overdue', roles: ['ADMIN', 'RECRUITER', 'HIRING_MANAGER'] },
  { to: '/reports', label: 'Reports', roles: ['ADMIN', 'RECRUITER', 'HIRING_MANAGER'] },
  { to: '/admin', label: 'Administration', roles: ['ADMIN'] },
]

/** Frame of the internal portal. The backend checks every permission again; this only hides what cannot work. */
export function AppLayout() {
  const user = useSessionUser()
  const location = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (user.role === 'CANDIDATE') return <NoAccess email={user.email} />

  const initials = user.fullName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()
  return (
    <div className="min-h-dvh">
      <a href="#content" className="sr-only z-50 rounded-md bg-card px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 print:hidden bg-topbar text-topbar-foreground">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:gap-8 sm:px-6">
          <NavLink to="/" className="flex shrink-0 items-center gap-2.5 font-semibold">
            <img src="/favicon.svg" alt="" className="size-8" /> ATS
          </NavLink>
          <nav aria-label="Main" className="flex h-full gap-1 overflow-x-auto">
            {NAVIGATION.filter((item) => item.roles.includes(user.role)).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn('flex items-center border-b-2 px-3 text-sm whitespace-nowrap', isActive ? 'border-indigo-400 font-medium' : 'border-transparent text-slate-300 hover:text-white')
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />
            <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Account"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-white/60"
            >
              {initials}
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-60">
              <div className="border-b px-2 pt-1 pb-2 text-sm">
                <p className="font-medium">{user.fullName}</p>
                <p className="truncate text-muted-foreground">{user.email}</p>
                <p className="text-xs text-muted-foreground">{humanize(user.role)}</p>
              </div>
              <DropdownMenuItem className="mt-1" onSelect={() => void signOut()}>
                <LogOut /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          </div>
        </div>
      </header>
      <main id="content" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  )
}

function NoAccess({ email }: { email: string }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="grid max-w-md justify-items-center gap-4">
        <h1 className="text-xl font-semibold">This account has no access to the portal</h1>
        <p className="text-sm text-muted-foreground">
          {email} is registered as a candidate. Ask an administrator to give you a recruiter, hiring manager or admin role, then sign in again.
        </p>
        <Button variant="outline" onClick={() => void signOut()}>
          Sign out
        </Button>
      </div>
    </main>
  )
}
