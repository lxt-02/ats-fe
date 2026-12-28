import { useMutation } from '@tanstack/react-query'
import { Link, Navigate, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/api'
import { humanize } from '@/lib/format'
import { useSessionExpired, useSessionUser, type Role } from '@/lib/session'
import { signInAs, startCorporateSignIn, startSignIn, useCorporateSignIns, type CorporateProvider } from './api'
import { GoogleMark } from './google-mark'

const { VITE_USE_MOCKS, VITE_LOCAL_LOGIN } = import.meta.env
const PROVIDERS: Record<CorporateProvider, string> = { KEYCLOAK: 'Keycloak', AZURE_AD: 'Microsoft', GOOGLE: 'Google' }
const DEMO_ROLES: Role[] = ['RECRUITER', 'HIRING_MANAGER', 'ADMIN']

export function LoginPage() {
  const user = useSessionUser()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from
  const expired = useSessionExpired()
  const demo = useMutation({ mutationFn: signInAs })
  if (user) return <Navigate to={from ?? '/'} replace />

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
            <p className="text-sm text-muted-foreground">Use your company account.</p>
          </div>
          {expired && (
            <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Your session has ended. Please sign in again.
            </p>
          )}
          {(VITE_USE_MOCKS || VITE_LOCAL_LOGIN) && (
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
          )}
          <CorporateSignIn returnTo={from} fallback={!VITE_USE_MOCKS && !VITE_LOCAL_LOGIN} />
          <p className="text-sm text-muted-foreground">
            Applied for a job?{' '}
            <Link to="/sign-in" className="text-primary hover:underline">
              Candidates sign in here
            </Link>
          </p>
        </div>
      </section>
    </main>
  )
}

/** `fallback` offers Google while no provider is set up, so that the first administrator can sign in and add one. */
function CorporateSignIn({ returnTo, fallback }: { returnTo?: string; fallback: boolean }) {
  const { data: options = [], isPending } = useCorporateSignIns()
  if (isPending) return null
  if (options.length === 0) {
    return (
      fallback && (
        <Button variant="outline" onClick={() => startSignIn('google')}>
          <GoogleMark />
          Continue with Google
        </Button>
      )
    )
  }
  return (
    <div className="grid gap-2">
      {options.map(({ id, provider }) => (
        <Button key={id} onClick={() => startCorporateSignIn(id, returnTo)}>
          Login with Corporate ID{options.length > 1 && ` (${PROVIDERS[provider]})`}
        </Button>
      ))}
    </div>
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
