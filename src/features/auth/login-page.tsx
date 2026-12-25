import { useMutation } from '@tanstack/react-query'
import { Navigate, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/api'
import { humanize } from '@/lib/format'
import { useSessionUser, type Role } from '@/lib/session'
import { signInAs, startGoogleSignIn } from './api'

const { VITE_USE_MOCKS, VITE_LOCAL_LOGIN } = import.meta.env
const DEMO_ROLES: Role[] = ['RECRUITER', 'HIRING_MANAGER', 'ADMIN']

export function LoginPage() {
  const user = useSessionUser()
  const location = useLocation()
  const demo = useMutation({ mutationFn: signInAs })
  if (user) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/'} replace />

  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-linear-to-br from-[#4338ca] to-[#6d28d9] p-12 text-white lg:flex">
        <Logo />
        <p className="max-w-md text-4xl leading-tight font-semibold text-balance">
          Every job, candidate and interview in one place.
        </p>
        <p className="text-sm text-white/80">Applicant Tracking System</p>
      </section>
      <section className="grid place-items-center p-6">
        <div className="grid w-full max-w-sm gap-6">
          <div className="text-primary lg:hidden">
            <Logo />
          </div>
          <div className="grid gap-1.5">
            <h1 className="text-2xl font-semibold">Sign in</h1>
            <p className="text-sm text-muted-foreground">Use your company Google account.</p>
          </div>
          {VITE_USE_MOCKS || VITE_LOCAL_LOGIN ? (
            <div className="grid gap-2">
              <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
                {VITE_USE_MOCKS ? 'Demo mode: sample data, no backend. Choose a role.' : 'Local test: real backend on this machine. Choose a role.'}
              </p>
              {DEMO_ROLES.map((role) => (
                <Button key={role} variant="outline" disabled={demo.isPending} onClick={() => demo.mutate(role)}>
                  {humanize(role)}
                </Button>
              ))}
              {demo.error && <p className="text-sm text-destructive">{errorMessage(demo.error)}</p>}
            </div>
          ) : (
            <Button variant="outline" onClick={startGoogleSignIn}>
              <GoogleMark />
              Continue with Google
            </Button>
          )}
        </div>
      </section>
    </main>
  )
}

function Logo() {
  return (
    <div className="flex items-center gap-3 text-lg font-semibold">
      <img src="/favicon.svg" alt="" className="size-9 rounded-lg ring-1 ring-white/30" />
      ATS
    </div>
  )
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M23.500 12.270c0-.79-.07-1.540-.2-2.270H12v4.510h6.470a5.530 5.530 0 0 1-2.400 3.580v3h3.860c2.260-2.090 3.570-5.170 3.570-8.820Z" />
      <path fill="#34A853" d="M12 24c3.240 0 5.950-1.080 7.930-2.910l-3.860-3c-1.080.72-2.450 1.160-4.070 1.160-3.130 0-5.780-2.110-6.730-4.960H1.290v3.090A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.270 14.290a7.200 7.200 0 0 1 0-4.580V6.620H1.290a12 12 0 0 0 0 10.760l3.980-3.090Z" />
      <path fill="#EA4335" d="M12 4.750c1.770 0 3.350.61 4.600 1.800l3.420-3.420A11.970 11.970 0 0 0 1.290 6.620l3.980 3.090C6.220 6.860 8.870 4.750 12 4.750Z" />
    </svg>
  )
}
