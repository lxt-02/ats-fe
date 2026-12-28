import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { errorMessage } from '@/lib/api'
import { AccountCard, FormProblem } from './account-card'
import { useForgotPassword, useResetPassword, useVerifyEmail } from './api'
import { email, password, PASSWORD_HINT } from './password-schema'

/** UC-01.10 */
export function ForgotPasswordPage() {
  const forgot = useForgotPassword()
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(z.object({ email })), defaultValues: { email: '' } })
  if (forgot.data) {
    return (
      <AccountCard title="Check your email">
        <p role="status">{forgot.data.message ?? 'If there is an account with this address, you will receive a link shortly.'}</p>
      </AccountCard>
    )
  }
  return (
    <AccountCard title="Reset your password" description="We email you a link that works for 30 minutes.">
      <form noValidate className="grid gap-4" onSubmit={handleSubmit((values) => forgot.mutate(values.email))}>
        <Field label="Email address" error={formState.errors.email?.message}>
          {(control) => <Input {...control} {...register('email')} type="email" autoComplete="email" />}
        </Field>
        {forgot.error && <FormProblem>{errorMessage(forgot.error)}</FormProblem>}
        <Button type="submit" loading={forgot.isPending}>
          Send link
        </Button>
      </form>
    </AccountCard>
  )
}

const resetSchema = z
  .object({ password, repeat: z.string() })
  .refine((values) => values.password === values.repeat, { path: ['repeat'], message: 'The passwords are not the same' })

export function ResetPasswordPage() {
  const token = useSearchParams()[0].get('token') ?? ''
  const navigate = useNavigate()
  const reset = useResetPassword()
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(resetSchema), defaultValues: { password: '', repeat: '' } })
  const { errors } = formState
  return (
    <AccountCard title="Choose a new password">
      <form
        noValidate
        className="grid gap-4"
        onSubmit={handleSubmit((values) =>
          reset.mutate(
            { token, newPassword: values.password },
            {
              onSuccess: () => {
                toast.success('Your password was changed. Please sign in.')
                void navigate('/sign-in')
              },
            },
          ),
        )}
      >
        <Field label="New password" required hint={PASSWORD_HINT} error={errors.password?.message}>
          {(control) => <Input {...control} {...register('password')} type="password" autoComplete="new-password" />}
        </Field>
        <Field label="Repeat the password" required error={errors.repeat?.message}>
          {(control) => <Input {...control} {...register('repeat')} type="password" autoComplete="new-password" />}
        </Field>
        {reset.error && (
          <FormProblem>
            {errorMessage(reset.error)}{' '}
            <Link to="/forgot-password" className="underline">
              Request a new link
            </Link>
          </FormProblem>
        )}
        <Button type="submit" loading={reset.isPending}>
          Change password
        </Button>
      </form>
    </AccountCard>
  )
}

export function VerifyEmailPage() {
  const token = useSearchParams()[0].get('token') ?? ''
  const { data, error } = useVerifyEmail(token)
  if (data) {
    return (
      <AccountCard title="Your email address is confirmed">
        <Button asChild className="justify-self-start">
          <Link to="/my-applications">See my applications</Link>
        </Button>
      </AccountCard>
    )
  }
  if (error || !token) {
    return (
      <AccountCard title="This link does not work" description="It may have been used already or be too old. Sign in to request a new one.">
        <FormProblem>{error ? errorMessage(error) : 'The link is incomplete.'}</FormProblem>
        <Button asChild variant="outline" className="justify-self-start">
          <Link to="/my-applications">Go to my applications</Link>
        </Button>
      </AccountCard>
    )
  }
  return <Skeleton className="mx-auto my-14 h-32 max-w-md" />
}
