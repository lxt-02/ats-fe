import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation } from 'react-router'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { errorMessage } from '@/lib/api'
import { useSessionUser } from '@/lib/session'
import { AccountCard, FormProblem } from './account-card'
import { usePasswordLogin, useRegister } from './api'
import { email, password, PASSWORD_HINT } from './password-schema'
import { SocialSignIn } from './social-sign-in'

/** Signed-in people have nothing to do on these pages. */
function useAfterSignIn() {
  const user = useSessionUser()
  const from = (useLocation().state as { from?: string } | null)?.from
  return user && (from ?? '/')
}

const signInSchema = z.object({ email, password: z.string().min(1, 'This field is required.') })

/** UC-01.8, UC-01.9 */
export function SignInPage() {
  const target = useAfterSignIn()
  const login = usePasswordLogin()
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(signInSchema), defaultValues: { email: '', password: '' } })
  if (target) return <Navigate to={target} replace />
  return (
    <AccountCard title="Sign in" description="See the status of your applications.">
      <form noValidate className="grid gap-4" onSubmit={handleSubmit((values) => login.mutate(values))}>
        <Field label="Email address" error={formState.errors.email?.message}>
          {(control) => <Input {...control} {...register('email')} type="email" autoComplete="email" />}
        </Field>
        <Field label="Password" error={formState.errors.password?.message}>
          {(control) => <Input {...control} {...register('password')} type="password" autoComplete="current-password" />}
        </Field>
        {login.error && <FormProblem>{errorMessage(login.error)}</FormProblem>}
        <Button type="submit" loading={login.isPending}>
          Sign in
        </Button>
        <Link to="/forgot-password" className="justify-self-center text-sm text-primary hover:underline">
          Forgot your password?
        </Link>
      </form>
      <SocialSignIn />
      <p className="text-center text-sm text-muted-foreground">
        No account yet?{' '}
        <Link to="/register" className="text-primary hover:underline">
          Create one
        </Link>
      </p>
    </AccountCard>
  )
}

const registerSchema = z.object({ fullName: z.string().trim().min(1, 'This field is required.').max(255, 'At most 255 characters'), email, password })

/** UC-01.7 */
export function RegisterPage() {
  const target = useAfterSignIn()
  const create = useRegister()
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(registerSchema), defaultValues: { fullName: '', email: '', password: '' } })
  const { errors } = formState
  if (target) return <Navigate to={target} replace />
  return (
    <AccountCard title="Create an account" description="Use the email address of your applications to follow them here.">
      <form noValidate className="grid gap-4" onSubmit={handleSubmit((values) => create.mutate(values))}>
        <Field label="Full name" required error={errors.fullName?.message}>
          {(control) => <Input {...control} {...register('fullName')} autoComplete="name" />}
        </Field>
        <Field label="Email address" required error={errors.email?.message}>
          {(control) => <Input {...control} {...register('email')} type="email" autoComplete="email" />}
        </Field>
        <Field label="Password" required hint={PASSWORD_HINT} error={errors.password?.message}>
          {(control) => <Input {...control} {...register('password')} type="password" autoComplete="new-password" />}
        </Field>
        {create.error && <FormProblem>{errorMessage(create.error)}</FormProblem>}
        <Button type="submit" loading={create.isPending}>
          Create account
        </Button>
      </form>
      <SocialSignIn />
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link to="/sign-in" className="text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </AccountCard>
  )
}
