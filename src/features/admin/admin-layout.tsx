import { Navigate, Outlet } from 'react-router'
import { useSessionUser } from '@/lib/session'

/** The pages of the administration are listed in the menu on the left. */
export function AdminLayout() {
  if (useSessionUser()?.role !== 'ADMIN') return <Navigate to="/overview" replace />
  return (
    <div className="grid grid-cols-1 gap-6">
      <Outlet />
    </div>
  )
}
