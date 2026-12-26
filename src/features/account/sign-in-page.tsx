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

const signInSchema = z.object({ email, password: z.string().min(1, 'Vui lòng nhập ô này.') })

/** UC-01.8, UC-01.9 */
export function SignInPage() {
  const target = useAfterSignIn()
  const login = usePasswordLogin()
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(signInSchema), defaultValues: { email: '', password: '' } })
  if (target) return <Navigate to={target} replace />
  return (
    <AccountCard title="Đăng nhập" description="Xem tình trạng các đơn ứng tuyển của bạn.">
      <form noValidate className="grid gap-4" onSubmit={handleSubmit((values) => login.mutate(values))}>
        <Field label="Địa chỉ email" error={formState.errors.email?.message}>
          {(control) => <Input {...control} {...register('email')} type="email" autoComplete="email" />}
        </Field>
        <Field label="Mật khẩu" error={formState.errors.password?.message}>
          {(control) => <Input {...control} {...register('password')} type="password" autoComplete="current-password" />}
        </Field>
        {login.error && <FormProblem>{errorMessage(login.error)}</FormProblem>}
        <Button type="submit" loading={login.isPending}>
          Đăng nhập
        </Button>
        <Link to="/forgot-password" className="justify-self-center text-sm text-primary hover:underline">
          Quên mật khẩu?
        </Link>
      </form>
      <SocialSignIn />
      <p className="text-center text-sm text-muted-foreground">
        Chưa có tài khoản?{' '}
        <Link to="/register" className="text-primary hover:underline">
          Tạo tài khoản
        </Link>
      </p>
    </AccountCard>
  )
}

const registerSchema = z.object({ fullName: z.string().trim().min(1, 'Vui lòng nhập ô này.').max(255, 'Tối đa 255 ký tự'), email, password })

/** UC-01.7 */
export function RegisterPage() {
  const target = useAfterSignIn()
  const create = useRegister()
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(registerSchema), defaultValues: { fullName: '', email: '', password: '' } })
  const { errors } = formState
  if (target) return <Navigate to={target} replace />
  return (
    <AccountCard title="Tạo tài khoản" description="Dùng đúng địa chỉ email đã nộp đơn để theo dõi đơn tại đây.">
      <form noValidate className="grid gap-4" onSubmit={handleSubmit((values) => create.mutate(values))}>
        <Field label="Họ và tên" required error={errors.fullName?.message}>
          {(control) => <Input {...control} {...register('fullName')} autoComplete="name" />}
        </Field>
        <Field label="Địa chỉ email" required error={errors.email?.message}>
          {(control) => <Input {...control} {...register('email')} type="email" autoComplete="email" />}
        </Field>
        <Field label="Mật khẩu" required hint={PASSWORD_HINT} error={errors.password?.message}>
          {(control) => <Input {...control} {...register('password')} type="password" autoComplete="new-password" />}
        </Field>
        {create.error && <FormProblem>{errorMessage(create.error)}</FormProblem>}
        <Button type="submit" loading={create.isPending}>
          Tạo tài khoản
        </Button>
      </form>
      <SocialSignIn />
      <p className="text-center text-sm text-muted-foreground">
        Đã có tài khoản?{' '}
        <Link to="/sign-in" className="text-primary hover:underline">
          Đăng nhập
        </Link>
      </p>
    </AccountCard>
  )
}
