import { useEffect } from 'react'
import { Link, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { signOut } from '@/features/auth/api'
import { useSessionUser } from '@/lib/session'
import { captureUtm } from './utm'

const COMPANY = import.meta.env.VITE_COMPANY_NAME ?? 'ATS'
const YEAR = new Date().getFullYear()

export function CareerLayout() {
  const user = useSessionUser()
  const { search } = useLocation()
  useEffect(() => captureUtm(search), [search])
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/careers" className="flex items-center gap-2.5 font-semibold">
            <img src="/favicon.svg" alt="" className="size-8" /> {COMPANY} Careers
          </Link>
          <nav aria-label="Account" className="flex flex-wrap justify-end gap-1">
            {user?.role === 'CANDIDATE' ? (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/my-applications">My applications</Link>
                </Button>
                <Button variant="ghost" size="sm" onClick={() => void signOut()}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                {!user && (
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/sign-in">Sign in</Link>
                  </Button>
                )}
                <Button asChild variant="ghost" size="sm">
                  <Link to="/login">{user ? 'Portal' : 'Staff'}</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="bg-topbar text-sm text-slate-300">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-4 py-8 sm:px-6">
          © {YEAR} {COMPANY}. All rights reserved.{' '}
          <Link to="/personal-data" className="underline-offset-4 hover:underline">
            My personal data
          </Link>
        </div>
      </footer>
      <ScrollRestoration />
    </div>
  )
}
