import { zodResolver } from '@hookform/resolvers/zod'
import { useRef, useState } from 'react'
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { DateInput } from '@/components/ui/date-input'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { CURRENCIES } from '@/features/jobs/types'
import { errorMessage } from '@/lib/api'
import { businessToday } from '@/lib/format'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { useOfferAction, useOfferForm, useRequiredApprovals, useSaveOffer, type Offer, type OfferForm } from './api'
import { APPROVER, salaryRange } from './labels'

const SALARY = /^\d{1,13}(\.\d{1,2})?$/
const DAY = 86_400_000
const REQUIRED = 'Vui lòng nhập ô này.'

const fields = z.object({
  baseSalary: z.string().refine((value) => value === '' || (SALARY.test(value) && Number(value) > 0), 'Nhập một số lớn hơn 0, tối đa 2 chữ số thập phân'),
  currency: z.enum(CURRENCIES),
  startDate: z.string(),
  validityDays: z.string().regex(/^([1-9]|1[0-4])?$/, 'Nhập một số nguyên từ 1 đến 14'),
  candidateNotes: z.string().max(2000, 'Tối đa 2.000 ký tự'),
  internalNotes: z.string().max(2000, 'Tối đa 2.000 ký tự'),
})
type Values = z.infer<typeof fields>

/** A draft may be incomplete; to submit, the offer must also start after its last day of validity. */
const complete = fields.superRefine((values, context) => {
  for (const path of ['baseSalary', 'startDate', 'validityDays'] as const) {
    if (!values[path]) context.addIssue({ code: 'custom', path: [path], message: REQUIRED })
  }
  if (!values.startDate || !values.validityDays) return
  const lastDay = new Date(Date.parse(businessToday()) + Number(values.validityDays) * DAY).toISOString().slice(0, 10)
  if (values.startDate <= lastDay) context.addIssue({ code: 'custom', path: ['startDate'], message: 'Ngày bắt đầu phải sau ngày hết hiệu lực của thư mời.' })
})

interface OfferFormDialogProps {
  applicationId: number
  candidateName: string
  /** The draft to edit; null for a new offer. */
  offer: Offer | null
  onClose: () => void
}

/** SCR-OFFER-001 */
export function OfferFormDialog(props: OfferFormDialogProps) {
  const start = useOfferForm(props.applicationId)
  if (start.data) return <TermsForm {...props} start={start.data} />
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && props.onClose()}
      title={`Thư mời cho ${props.candidateName}`}
      footer={
        <Button variant="outline" onClick={props.onClose}>
          Đóng
        </Button>
      }
    >
      {start.error ? <p className="text-sm text-destructive">{errorMessage(start.error)}</p> : <Skeleton className="h-60" />}
    </Dialog>
  )
}

function TermsForm({ applicationId, candidateName, offer, onClose, start }: OfferFormDialogProps & { start: OfferForm }) {
  /** The draft as last saved: a failed submission after a successful save must not create a second offer. */
  const [saved, setSaved] = useState(offer)
  const [problem, setProblem] = useState<string | null>(null)
  const submitting = useRef(false)
  const resolver: Resolver<Values> = (values, context, options) => zodResolver(submitting.current ? complete : fields)(values, context, options)
  const { register, control, handleSubmit, formState } = useForm<Values>({
    resolver,
    defaultValues: {
      baseSalary: offer?.baseSalary?.toString() ?? '',
      currency: offer?.currency ?? start.currency,
      startDate: offer?.startDate ?? '',
      validityDays: (offer ? offer.validityDays : start.validityDays)?.toString() ?? '',
      candidateNotes: offer?.candidateNotes ?? '',
      internalNotes: offer?.internalNotes ?? '',
    },
  })
  const { errors, isSubmitting } = formState
  const save = useSaveOffer()
  const action = useOfferAction()

  const persist = async (values: Values) => {
    setProblem(null)
    try {
      const result = await save.mutateAsync({
        applicationId,
        offer: saved,
        terms: {
          baseSalary: values.baseSalary ? Number(values.baseSalary) : null,
          currency: values.currency,
          startDate: values.startDate || null,
          validityDays: values.validityDays ? Number(values.validityDays) : null,
          candidateNotes: values.candidateNotes.trim() || null,
          internalNotes: values.internalNotes.trim() || null,
        },
      })
      setSaved(result)
      if (submitting.current) {
        const { message } = await action.mutateAsync({ id: result.id, action: 'submit' })
        toast.success(message ?? 'Đã gửi thư mời đi duyệt.')
      } else {
        toast.success('Đã lưu bản nháp.')
      }
      onClose()
    } catch (error) {
      setProblem(errorMessage(error))
    }
  }
  const saveAs = (submit: boolean) => {
    submitting.current = submit
    void handleSubmit(persist)()
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Thư mời cho ${candidateName}`}
      description={`Phòng ban: ${start.team?.name ?? '—'} · Mức lương của tin: ${salaryRange(start.jobSalary)}`}
      footer={
        <>
          <Button variant="outline" disabled={isSubmitting} onClick={() => saveAs(false)}>
            Lưu bản nháp
          </Button>
          <Button loading={isSubmitting} onClick={() => saveAs(true)}>
            Gửi duyệt
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_7rem]">
          <Field label="Lương cơ bản" required hint="Trước thuế, mỗi tháng" error={errors.baseSalary?.message}>
            {(field) => <Input {...field} {...register('baseSalary')} inputMode="decimal" />}
          </Field>
          <Controller
            control={control}
            name="currency"
            render={({ field }) => (
              <Field label="Loại tiền" required>
                {(props) => <Select {...props} value={field.value} onValueChange={field.onChange} options={CURRENCIES.map((value) => ({ value, label: value }))} />}
              </Field>
            )}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ngày bắt đầu" required error={errors.startDate?.message}>
            {(field) => (
              <Controller name="startDate" control={control} render={({ field: { value, onChange, onBlur } }) => <DateInput {...field} min={businessToday()} value={value} onChange={onChange} onBlur={onBlur} />} />
            )}
          </Field>
          <Field label="Số ngày hiệu lực" required hint="Từ 1 đến 14, tính từ ngày gửi" error={errors.validityDays?.message}>
            {(field) => <Input {...field} {...register('validityDays')} type="number" min={1} max={14} />}
          </Field>
        </div>
        <Field label="Ghi chú cho ứng viên" hint="Hiện trong email mời nhận việc" error={errors.candidateNotes?.message}>
          {(field) => <Textarea {...field} {...register('candidateNotes')} maxLength={2000} />}
        </Field>
        <Field label="Ghi chú nội bộ" hint="Chỉ người duyệt thấy" error={errors.internalNotes?.message}>
          {(field) => <Textarea {...field} {...register('internalNotes')} maxLength={2000} />}
        </Field>
        <ApprovalPreview applicationId={applicationId} terms={useWatch({ control })} />
        {problem && (
          <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
            {problem}
          </p>
        )}
      </div>
    </Dialog>
  )
}

function ApprovalPreview({ applicationId, terms }: { applicationId: number; terms: Partial<Values> }) {
  const typed = useDebouncedValue(terms.baseSalary ?? '', 400)
  const salary = SALARY.test(typed) && Number(typed) > 0 ? Number(typed) : null
  const { data, error } = useRequiredApprovals(applicationId, salary, terms.currency ?? 'VND')
  return (
    <div className="grid gap-1 rounded-md bg-muted/60 p-3 text-sm" aria-live="polite">
      <p className="font-medium">Cần những người sau duyệt</p>
      {error ? (
        <p className="text-destructive">{errorMessage(error)}</p>
      ) : salary !== null && data ? (
        <ol className="list-decimal pl-5">
          {data.map((step) => (
            <li key={step.level}>
              {APPROVER[step.role]}: {step.reason}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-muted-foreground">Nhập mức lương để biết ai cần duyệt.</p>
      )}
    </div>
  )
}
