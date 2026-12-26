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
      <AccountCard title="Hãy kiểm tra email">
        <p role="status">{forgot.data.message ?? 'Nếu địa chỉ này có tài khoản, bạn sẽ sớm nhận được một link.'}</p>
      </AccountCard>
    )
  }
  return (
    <AccountCard title="Đặt lại mật khẩu" description="Chúng tôi sẽ gửi cho bạn một link có hiệu lực trong 30 phút.">
      <form noValidate className="grid gap-4" onSubmit={handleSubmit((values) => forgot.mutate(values.email))}>
        <Field label="Địa chỉ email" error={formState.errors.email?.message}>
          {(control) => <Input {...control} {...register('email')} type="email" autoComplete="email" />}
        </Field>
        {forgot.error && <FormProblem>{errorMessage(forgot.error)}</FormProblem>}
        <Button type="submit" loading={forgot.isPending}>
          Gửi link
        </Button>
      </form>
    </AccountCard>
  )
}

const resetSchema = z
  .object({ password, repeat: z.string() })
  .refine((values) => values.password === values.repeat, { path: ['repeat'], message: 'Hai mật khẩu không giống nhau' })

export function ResetPasswordPage() {
  const token = useSearchParams()[0].get('token') ?? ''
  const navigate = useNavigate()
  const reset = useResetPassword()
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(resetSchema), defaultValues: { password: '', repeat: '' } })
  const { errors } = formState
  return (
    <AccountCard title="Đặt mật khẩu mới">
      <form
        noValidate
        className="grid gap-4"
        onSubmit={handleSubmit((values) =>
          reset.mutate(
            { token, newPassword: values.password },
            {
              onSuccess: () => {
                toast.success('Đã đổi mật khẩu. Mời bạn đăng nhập.')
                void navigate('/sign-in')
              },
            },
          ),
        )}
      >
        <Field label="Mật khẩu mới" required hint={PASSWORD_HINT} error={errors.password?.message}>
          {(control) => <Input {...control} {...register('password')} type="password" autoComplete="new-password" />}
        </Field>
        <Field label="Nhập lại mật khẩu" required error={errors.repeat?.message}>
          {(control) => <Input {...control} {...register('repeat')} type="password" autoComplete="new-password" />}
        </Field>
        {reset.error && (
          <FormProblem>
            {errorMessage(reset.error)}{' '}
            <Link to="/forgot-password" className="underline">
              Lấy link mới
            </Link>
          </FormProblem>
        )}
        <Button type="submit" loading={reset.isPending}>
          Đổi mật khẩu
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
      <AccountCard title="Đã xác nhận địa chỉ email">
        <Button asChild className="justify-self-start">
          <Link to="/my-applications">Xem các đơn của tôi</Link>
        </Button>
      </AccountCard>
    )
  }
  if (error || !token) {
    return (
      <AccountCard title="Link này không dùng được" description="Link có thể đã được dùng hoặc đã hết hạn. Hãy đăng nhập để lấy link mới.">
        <FormProblem>{error ? errorMessage(error) : 'Link bị thiếu một phần.'}</FormProblem>
        <Button asChild variant="outline" className="justify-self-start">
          <Link to="/my-applications">Đến các đơn của tôi</Link>
        </Button>
      </AccountCard>
    )
  }
  return <Skeleton className="mx-auto my-14 h-32 max-w-md" />
}
