import { LoaderCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/api'
import { completeGoogleSignIn } from './api'

export function GoogleCallbackPage() {
  const { search } = useLocation()
  const navigate = useNavigate()
  const [error, setError] = useState<string>()

  useEffect(() => {
    completeGoogleSignIn(search).then(
      () => navigate('/', { replace: true }),
      (cause: unknown) => setError(errorMessage(cause)),
    )
  }, [search, navigate])

  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      {error ? (
        <div className="grid justify-items-center gap-4">
          <h1 className="text-xl font-semibold">Sign-in failed</h1>
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button asChild>
            <Link to="/login">Back to sign in</Link>
          </Button>
        </div>
      ) : (
        <p role="status" className="flex items-center gap-2 text-muted-foreground">
          <LoaderCircle className="size-5 animate-spin" /> Signing you in…
        </p>
      )}
    </main>
  )
}
