import { zodResolver } from '@hookform/resolvers/zod'
import { CircleCheck, X } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { FileDrop, FileTypeIcon } from '@/components/file-drop'
import { Button } from '@/components/ui/button'
import { CheckboxField } from '@/components/ui/checkbox-field'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError, errorMessage } from '@/lib/api'
import { cvProblem } from '@/lib/cv-file'
import { formatSize } from '@/lib/format'
import { humanize } from '@/lib/labels'
import { SOURCES } from '@/lib/sources'
import { useApply, useCareerJob, usePrivacyNotice, type CareerJob } from './api'
import { JobSummary, JobUnavailable } from './job-summary'
import { PrivacyNoticeLink } from './privacy-notice'
import { capturedUtm } from './utm'

const REQUIRED = 'Vui lòng nhập ô này.'
const schema = z.object({
  fullName: z.string().trim().min(1, REQUIRED).min(2, 'Ít nhất 2 ký tự').max(100, 'Tối đa 100 ký tự'),
  email: z.string().trim().min(1, REQUIRED).pipe(z.email('Địa chỉ email không hợp lệ.')),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?[0-9][0-9 .-]{7,18}[0-9])?$/, 'Số điện thoại không hợp lệ.'),
  cv: z.custom<File | null>().superRefine((file, context) => {
    const problem = file ? cvProblem(file) : REQUIRED
    if (problem) context.addIssue({ code: 'custom', message: problem })
  }),
  coverLetter: z.string().max(5000, 'Tối đa 5.000 ký tự'),
  source: z.string(),
  referralCode: z.string().trim().max(20, 'Tối đa 20 ký tự'),
  privacyConsent: z.boolean().refine(Boolean, 'Hãy đồng ý với thông báo quyền riêng tư để nộp đơn.'),
  talentPoolConsent: z.boolean(),
})
type ApplyValues = z.infer<typeof schema>

/** SCR-CS-002 and its error states SCR-CS-002a */
export function ApplyPage() {
  const { data: job, error } = useCareerJob(Number(useParams().id))
  if (error) return <JobUnavailable error={error} />
  if (!job) return <Skeleton className="mx-auto my-10 h-120 max-w-6xl" />
  if (!job.acceptingApplications) return <JobUnavailable error={new Error('Vị trí này không còn nhận đơn.')} />
  return <ApplyForm job={job} />
}

function ApplyForm({ job }: { job: CareerJob }) {
  const apply = useApply(job.id)
  const notice = usePrivacyNotice()
  const { register, control, handleSubmit, setError, setValue, formState } = useForm<ApplyValues>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', email: '', phone: '', cv: null, coverLetter: '', source: '', referralCode: '', privacyConsent: false, talentPoolConsent: false },
  })
  const { errors, isSubmitting } = formState
  const coverLetter = useWatch({ control, name: 'coverLetter' })

  const submit = async ({ cv, ...values }: ApplyValues) => {
    const form = new FormData()
    for (const [name, value] of Object.entries({ ...values, ...capturedUtm() })) if (value) form.set(name, String(value))
    form.set('privacyNoticeVersion', notice.data!.version)
    form.set('cv', cv!)
    try {
      await apply.mutateAsync(form)
      window.scrollTo(0, 0)
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.rule === 'APPLICATION_R1') return setError('email', { message: error.message }, { shouldFocus: true })
        if (error.rule?.startsWith('CV_') || error.rule === 'FILE_R1') return setError('cv', { message: error.message })
        if (error.rule === 'PRIVACY_R2') {
          // A new version was published while the form was open: it has to be read and agreed to again.
          await notice.refetch()
          setValue('privacyConsent', false)
          return setError('privacyConsent', { message: error.message })
        }
        for (const { field, message } of error.fieldErrors) if (field in schema.shape) setError(field as keyof ApplyValues, { message })
      }
      toast.error(errorMessage(error))
    }
  }

  if (apply.data) {
    return (
      <div className="mx-auto grid max-w-lg justify-items-center gap-4 px-4 py-20 text-center">
        <CircleCheck className="size-14 text-success" />
        <h1 className="text-2xl font-semibold text-balance">Bạn đã nộp đơn thành công!</h1>
        <p>
          Mã đơn: <strong>{apply.data.applicationCode}</strong>
        </p>
        <p className="text-sm text-muted-foreground">Chúng tôi đang gửi email xác nhận cho bạn.</p>
        <Button asChild>
          <Link to="/careers">Về danh sách việc làm</Link>
        </Button>
      </div>
    )
  }

  const meta = [job.department?.name, job.location, job.employmentType && humanize(job.employmentType)].filter(Boolean).join(' · ')
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <nav aria-label="Đường dẫn" className="flex flex-wrap gap-2 text-sm text-muted-foreground">
        <Link to="/careers" className="hover:text-foreground">
          Việc làm
        </Link>
        <span aria-hidden>›</span>
        <Link to={`/careers/${job.id}`} className="hover:text-foreground">
          {job.title}
        </Link>
        <span aria-hidden>›</span>
        <span aria-current="page" className="text-foreground">
          Nộp đơn
        </span>
      </nav>
      <h1 className="mt-4 text-[28px] font-bold tracking-tight text-balance">Ứng tuyển {job.title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{meta}</p>

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <form noValidate onSubmit={handleSubmit(submit)} className="grid grid-cols-1 gap-5 rounded-xl border bg-card p-5 shadow-xs sm:grid-cols-2 sm:p-6">
          <p className="rounded-md bg-blue-50 px-3 py-2 text-sm text-blue-900 sm:col-span-2">Không cần tài khoản. Bạn chỉ cần điền thông tin và tải CV lên.</p>
          <h2 className="font-semibold sm:col-span-2">Thông tin cá nhân</h2>
          <Field label="Họ và tên" required error={errors.fullName?.message} className="sm:col-span-2">
            {(field) => <Input {...field} {...register('fullName')} autoComplete="name" placeholder="Nhập họ và tên" />}
          </Field>
          <Field label="Địa chỉ email" required error={errors.email?.message}>
            {(field) => <Input {...field} {...register('email')} type="email" autoComplete="email" placeholder="ten.cua.ban@example.com" />}
          </Field>
          <Field label="Số điện thoại" error={errors.phone?.message}>
            {(field) => <Input {...field} {...register('phone')} type="tel" autoComplete="tel" placeholder="+84 912 345 678" />}
          </Field>
          <Controller
            control={control}
            name="cv"
            render={({ field }) => (
              <Field label="CV" required error={errors.cv?.message} className="sm:col-span-2">
                {(props) => (
                  <>
                    <FileDrop
                      id={props.id}
                      title="Kéo thả CV vào đây"
                      hint="Định dạng: PDF, DOCX · Tối đa 5MB"
                      accept=".pdf,.docx"
                      invalid={props['aria-invalid']}
                      describedBy={props['aria-describedby']}
                      onFiles={([file]) => setValue('cv', file, { shouldValidate: true })}
                    />
                    {field.value && (
                      <div className="flex items-center gap-3 rounded-md border p-3 text-sm">
                        <FileTypeIcon name={field.value.name} />
                        <span className="min-w-0 flex-1 truncate">{field.value.name}</span>
                        <span className="text-muted-foreground">{formatSize(field.value.size)}</span>
                        <Button variant="ghost" size="icon" aria-label="Bỏ file" onClick={() => field.onChange(null)}>
                          <X />
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </Field>
            )}
          />
          <h2 className="font-semibold sm:col-span-2">
            Thông tin thêm <span className="font-normal text-muted-foreground">(không bắt buộc)</span>
          </h2>
          <Field label="Thư giới thiệu" error={errors.coverLetter?.message} hint={`${coverLetter.length} / 5.000`} className="sm:col-span-2">
            {(field) => (
              <Textarea {...field} {...register('coverLetter')} rows={5} placeholder="Vì sao bạn quan tâm và phù hợp với vị trí này..." />
            )}
          </Field>
          <Controller
            control={control}
            name="source"
            render={({ field }) => (
              <Field label="Bạn biết tin tuyển dụng qua đâu?">
                {(props) => <Select {...props} value={field.value} onValueChange={field.onChange} options={SOURCES} placeholder="Chọn nguồn" />}
              </Field>
            )}
          />
          <Field label="Mã giới thiệu" error={errors.referralCode?.message}>
            {(field) => <Input {...field} {...register('referralCode')} maxLength={20} placeholder="Nhập mã giới thiệu nếu có" />}
          </Field>
          <div className="grid gap-4 border-t pt-5 sm:col-span-2">
            <Controller
              control={control}
              name="privacyConsent"
              render={({ field }) => (
                <CheckboxField
                  label="Tôi đã đọc thông báo quyền riêng tư và đồng ý cho dùng dữ liệu của tôi cho đơn này."
                  required
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={!notice.data}
                  error={errors.privacyConsent?.message}
                >
                  <PrivacyNoticeLink />
                </CheckboxField>
              )}
            />
            <Controller
              control={control}
              name="talentPoolConsent"
              render={({ field }) => (
                <CheckboxField
                  label="Lưu hồ sơ của tôi tối đa 12 tháng để liên hệ về các công việc khác."
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </div>
          <Button type="submit" loading={isSubmitting} className="sm:col-span-2">
            Nộp đơn
          </Button>
          <p className="text-xs text-muted-foreground sm:col-span-2">Các ô có dấu * là bắt buộc</p>
        </form>
        <JobSummary job={job} />
      </div>
    </div>
  )
}
