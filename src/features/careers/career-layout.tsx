import { useEffect } from 'react'
import { Link, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { captureUtm } from './utm'

const COMPANY = import.meta.env.VITE_COMPANY_NAME ?? 'ATS'
const YEAR = new Date().getFullYear()

export function CareerLayout() {
  const { search } = useLocation()
  useEffect(() => captureUtm(search), [search])
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/careers" className="flex items-center gap-2.5 font-semibold">
            <img src="/favicon.svg" alt="" className="size-8" /> {COMPANY} Careers
          </Link>
          <Button asChild variant="ghost" size="sm">
            <Link to="/login">Staff sign in</Link>
          </Button>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="bg-topbar text-sm text-slate-300">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          © {YEAR} {COMPANY}. All rights reserved.
        </div>
      </footer>
      <ScrollRestoration />
    </div>
  )
}
