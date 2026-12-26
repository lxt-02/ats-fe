import { zodResolver } from '@hookform/resolvers/zod'
import { Download } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useParams } from 'react-router'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { AccountCard, FormProblem } from '@/features/account/account-card'
import { email } from '@/features/account/password-schema'
import { FormDialog } from '@/features/pipeline/form-dialog'
import { errorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { saveFile } from '@/lib/save-file'
import { usePersonalData, usePersonalDataAction, useRequestDataLink } from './api'

/** UC-01.14, step 1: the answer is the same for known and unknown addresses. */
export function RequestDataLinkPage() {
  const send = useRequestDataLink()
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(z.object({ email })), defaultValues: { email: '' } })
  return (
    <AccountCard title="Dữ liệu cá nhân của tôi" description="Nhận bản sao dữ liệu trong các đơn của bạn, hoặc yêu cầu xóa. Chúng tôi gửi link qua email để xác nhận địa chỉ là của bạn.">
      {send.data ? (
        <p role="status">{send.data.message}</p>
      ) : (
        <form noValidate className="grid gap-4" onSubmit={handleSubmit((values) => send.mutate(values.email))}>
          <Field label="Địa chỉ email trong đơn ứng tuyển" error={formState.errors.email?.message}>
            {(control) => <Input {...control} {...register('email')} type="email" autoComplete="email" />}
          </Field>
          {send.error && <FormProblem>{errorMessage(send.error)}</FormProblem>}
          <Button type="submit" loading={send.isPending}>
            Gửi link
          </Button>
        </form>
      )}
    </AccountCard>
  )
}

/** Steps 4 to 6. The link works for one choice. */
export function PersonalDataPage() {
  const token = useParams().token!
  const { data, error } = usePersonalData(token)
  const [dialog, setDialog] = useState<'erase' | 'withdraw-talent-pool' | null>(null)
  const [exported, setExported] = useState(false)
  const action = usePersonalDataAction(token)

  if (error) {
    return (
      <AccountCard title="Dữ liệu cá nhân của tôi">
        <FormProblem>{errorMessage(error)}</FormProblem>
        <Button asChild className="justify-self-start">
          <Link to="/personal-data">Lấy link mới</Link>
        </Button>
      </AccountCard>
    )
  }
  if (!data) return <Skeleton className="mx-auto my-14 h-64 max-w-md" />
  if (action.data || exported) {
    return (
      <AccountCard title="Dữ liệu cá nhân của tôi">
        <p role="status">{action.data?.message ?? 'Đang tải file về. Link này không dùng lại được nữa.'}</p>
      </AccountCard>
    )
  }
  const erasing = dialog === 'erase'
  return (
    <AccountCard title="Dữ liệu cá nhân của tôi" description={`Hãy chọn một mục. Link dùng được một lần, đến ${formatDateTime(data.linkExpiresAt)} (giờ Việt Nam).`}>
      <Choice title="Nhận bản sao" text="Tải mọi dữ liệu chúng tôi lưu về bạn trong một file ZIP.">
        <Button
          variant="outline"
          onClick={() => void saveFile(`/public/personal-data/${token}/export`, 'personal-data.zip', { method: 'POST', anonymous: true }).then(setExported)}
        >
          <Download /> Tải về
        </Button>
      </Choice>
      {data.inTalentPool && (
        <Choice title="Ngừng gợi ý việc làm" text="Chúng tôi không liên hệ bạn về công việc khác nữa. Các đơn hiện tại vẫn tiếp tục.">
          <Button variant="outline" onClick={() => setDialog('withdraw-talent-pool')}>
            Rút lại đồng ý
          </Button>
        </Choice>
      )}
      <Choice title="Xóa dữ liệu của tôi" text="Các đơn đang mở sẽ kết thúc; tên, thông tin liên hệ và CV của bạn bị xóa vĩnh viễn.">
        <Button variant="outline" className="text-destructive" onClick={() => setDialog('erase')}>
          Xóa dữ liệu của tôi
        </Button>
      </Choice>
      {dialog && (
        <FormDialog
          title={erasing ? 'Xóa dữ liệu của bạn?' : 'Ngừng gợi ý việc làm?'}
          description={erasing ? 'Các đơn và thư mời đang mở sẽ kết thúc. Việc này không hoàn tác được.' : undefined}
          submitLabel={erasing ? 'Xóa dữ liệu của tôi' : 'Rút lại đồng ý'}
          destructive={erasing}
          pending={action.isPending}
          error={action.error}
          onClose={() => {
            setDialog(null)
            action.reset()
          }}
          onSubmit={() => action.mutate(dialog)}
        />
      )}
    </AccountCard>
  )
}

function Choice({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="grid justify-items-start gap-3 rounded-xl border bg-card p-5 shadow-xs">
      <div className="grid gap-1">
        <h2 className="font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
      {children}
    </section>
  )
}
