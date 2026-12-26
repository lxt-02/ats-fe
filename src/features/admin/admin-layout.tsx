import { Navigate, NavLink, Outlet } from 'react-router'
import { useSessionUser } from '@/lib/session'
import { cn } from '@/lib/utils'

const SECTIONS = [
  {
    title: 'Access',
    pages: [
      { to: '/admin/users', label: 'Users and roles' },
      { to: '/admin/departments', label: 'Teams and units' },
      { to: '/admin/sso', label: 'Single sign-on' },
    ],
  },
  {
    title: 'Recruitment',
    pages: [
      { to: '/admin/stages', label: 'Pipeline stages' },
      { to: '/admin/stage-limits', label: 'Stage time limits' },
      { to: '/admin/skills', label: 'Skills' },
      { to: '/admin/interview-templates', label: 'Interview Notes' },
      { to: '/admin/offer-policy', label: 'Offer approval' },
    ],
  },
  {
    title: 'Email',
    pages: [
      { to: '/admin/email-templates', label: 'Email templates' },
      { to: '/admin/emails', label: 'Sent emails' },
    ],
  },
  {
    title: 'Compliance and operation',
    pages: [
      { to: '/admin/audit-log', label: 'Audit log' },
      { to: '/admin/privacy', label: 'Personal data' },
      { to: '/admin/failed-events', label: 'Failed events' },
    ],
  },
]

export function AdminLayout() {
  if (useSessionUser()?.role !== 'ADMIN') return <Navigate to="/jobs" replace />
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10">
      <nav aria-label="Administration" className="flex gap-4 overflow-x-auto pb-2 lg:grid lg:gap-5">
        {SECTIONS.map((section) => (
          <div key={section.title} className="flex shrink-0 gap-1 lg:grid">
            <h2 className="hidden px-3 text-xs font-medium text-muted-foreground lg:block">{section.title}</h2>
            {section.pages.map((page) => (
              <NavLink
                key={page.to}
                to={page.to}
                className={({ isActive }) => cn('rounded-md px-3 py-1.5 text-sm whitespace-nowrap', isActive ? 'bg-secondary font-medium text-primary' : 'hover:bg-accent')}
              >
                {page.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="grid grid-cols-1 gap-6">
        <Outlet />
      </div>
    </div>
  )
}
