import { Link, Navigate, Outlet } from 'react-router'
import { Button } from '@/components/ui/button'
import { useSessionUser } from '@/lib/session'

/** Visitors land on the Career Site, candidates at their applications, staff in the portal. */
export function Home() {
  const user = useSessionUser()
  return <Navigate to={!user ? '/careers' : user.role === 'CANDIDATE' ? '/my-applications' : '/overview'} replace />
}

/** Editing jobs and browsing the candidate database is for recruiters and admins, not hiring managers. */
export function RequireRecruiter() {
  return useSessionUser()?.role === 'HIRING_MANAGER' ? <Navigate to="/overview" replace /> : <Outlet />
}

export function MessagePage({ title }: { title: string }) {
  return (
    <main className="grid min-h-[60dvh] place-items-center text-center">
      <div className="grid justify-items-center gap-4">
        <h1 className="text-xl font-semibold">{title}</h1>
        <Button asChild variant="outline">
          <Link to="/">Về trang chính</Link>
        </Button>
      </div>
    </main>
  )
}
