import { zodResolver } from '@hookform/resolvers/zod'
import { BellRing } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { email } from '@/features/account/password-schema'
import { errorMessage } from '@/lib/api'
import { describeAlert, useCreateJobAlert } from './api'

interface JobAlertFormProps {
  keyword: string
  departmentId: string
  departmentName: string | null
  location: string
}

/** Subscribes to emails about new jobs that match the current search. */
export function JobAlertForm({ keyword, departmentId, departmentName, location }: JobAlertFormProps) {
  const create = useCreateJobAlert()
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(z.object({ email })), defaultValues: { email: '' } })
  const scope = describeAlert({ keyword, departmentName, location })
  return (
    <section aria-labelledby="job-alert" className="mt-12 grid gap-5 rounded-xl border bg-card p-6 shadow-xs md:grid-cols-2 md:items-center">
      <div className="flex gap-3">
        <BellRing className="mt-0.5 size-5 shrink-0 text-primary" />
        <div className="grid min-w-0 gap-1">
          <h2 id="job-alert" className="font-semibold">
            Nhận tin khi có việc mới
          </h2>
          <p className="text-sm break-words text-muted-foreground">{scope ? `Chúng tôi sẽ gửi email khi có việc mới về ${scope}.` : 'Chúng tôi sẽ gửi email khi có việc mới. Hãy tìm hoặc lọc trước nếu bạn chỉ muốn nhận một số tin.'}</p>
        </div>
      </div>
      {create.data ? (
        <p role="status" className="text-sm">
          {create.data.message ?? 'Hãy mở email để xác nhận.'}
        </p>
      ) : (
        <form
          noValidate
          className="flex flex-wrap items-start gap-2"
          onSubmit={handleSubmit((values) => create.mutate({ email: values.email, keyword: keyword || null, departmentId: Number(departmentId) || null, location: location || null }))}
        >
          <Field label="Địa chỉ email" className="min-w-48 flex-1" error={formState.errors.email?.message ?? (create.error ? errorMessage(create.error) : undefined)}>
            {(control) => <Input {...control} {...register('email')} type="email" autoComplete="email" />}
          </Field>
          <Button type="submit" className="mt-6.5" loading={create.isPending}>
            Nhận tin
          </Button>
        </form>
      )}
    </section>
  )
}
