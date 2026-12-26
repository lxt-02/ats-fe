import { LoaderCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { ApiError, errorMessage } from '@/lib/api'
import { completeSignIn, returnPath, type Provider } from './api'

export function CallbackPage({ provider }: { provider: Provider }) {
  const { search } = useLocation()
  const navigate = useNavigate()
  const [error, setError] = useState<unknown>()

  useEffect(() => {
    completeSignIn(provider, search).then(
      () => navigate(returnPath(provider), { replace: true }),
      setError,
    )
  }, [provider, search, navigate])

  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      {error ? (
        <div className="grid justify-items-center gap-4">
          <h1 className="text-xl font-semibold">{error instanceof ApiError && error.status === 403 ? 'Không có quyền truy cập' : 'Đăng nhập không thành công'}</h1>
          <p className="text-sm text-muted-foreground">{errorMessage(error)}</p>
          <Button asChild>
            <Link to="/login">Về trang đăng nhập</Link>
          </Button>
        </div>
      ) : (
        <p role="status" className="flex items-center gap-2 text-muted-foreground">
          <LoaderCircle className="size-5 animate-spin" /> Đang đăng nhập…
        </p>
      )}
    </main>
  )
}
