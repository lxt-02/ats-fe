import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Loaded } from '@/components/ui/loaded'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { CURRENCIES } from '@/features/jobs/types'
import { toastError } from '@/lib/use-write'
import { useOfferPolicy, useSaveOfferPolicy, type OfferPolicy } from './api'

/** UC-04.7 */
export function OfferPolicyPage() {
  return (
    <>
      <PageHeader title="Duyệt thư mời nhận việc" description="Trưởng bộ phận duyệt mọi thư mời. Giám đốc nhân sự duyệt thêm khi lương cao hơn mức của tin tuyển dụng, hoặc cao hơn các mức dưới đây khi tin không ghi lương tối đa." />
      <Loaded query={useOfferPolicy()} noun="cài đặt">
        {(policy) => <PolicyForm policy={policy} />}
      </Loaded>
    </>
  )
}

function PolicyForm({ policy }: { policy: OfferPolicy }) {
  const [email, setEmail] = useState(policy.hrDirectorEmail ?? '')
  const [days, setDays] = useState(policy.defaultValidityDays)
  const [limits, setLimits] = useState(policy.limits)
  const save = useSaveOfferPolicy()
  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate({ hrDirectorEmail: email.trim(), defaultValidityDays: days, limits }, { onSuccess: () => toast.success('Đã lưu. Áp dụng cho các thư mời gửi duyệt từ bây giờ.'), onError: toastError })
      }}
    >
      <Panel title="Người duyệt">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Địa chỉ email của giám đốc nhân sự" required hint="Nhận link để duyệt, không cần tài khoản">
            {(control) => <Input {...control} type="email" required maxLength={255} value={email} onChange={(event) => setEmail(event.target.value)} />}
          </Field>
          <Field label="Số ngày hiệu lực mặc định" required hint="Từ 1 đến 14, tính từ ngày gửi">
            {(control) => <Input {...control} type="number" required min={1} max={14} value={days || ''} onChange={(event) => setDays(event.target.valueAsNumber || 0)} />}
          </Field>
        </div>
      </Panel>
      <Panel title="Mức lương tối đa mỗi tháng">
        <p className="text-sm text-muted-foreground">Để trống một loại tiền thì luôn cần giám đốc nhân sự duyệt.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {CURRENCIES.map((currency) => (
            <Field key={currency} label={currency}>
              {(control) => (
                <Input
                  {...control}
                  type="number"
                  min={1}
                  value={limits[currency] ?? ''}
                  onChange={(event) => setLimits({ ...limits, [currency]: event.target.value === '' ? undefined : event.target.valueAsNumber })}
                />
              )}
            </Field>
          ))}
        </div>
      </Panel>
      <Button type="submit" className="justify-self-start" loading={save.isPending}>
        Lưu
      </Button>
    </form>
  )
}
