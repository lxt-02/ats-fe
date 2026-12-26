import { Button } from '@/components/ui/button'
import { startSignIn } from '@/features/auth/api'
import { GoogleMark } from '@/features/auth/google-mark'

export function SocialSignIn() {
  return (
    <div className="grid gap-3">
      <p className="flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or</p>
      <Button variant="outline" onClick={() => startSignIn('google')}>
        <GoogleMark /> Continue with Google
      </Button>
      <Button variant="outline" onClick={() => startSignIn('linkedin')}>
        Continue with LinkedIn
      </Button>
    </div>
  )
}
