import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Lock } from 'lucide-react'
import { useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { Controller, useForm, type Resolver } from 'react-hook-form'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { RichTextEditor } from '@/components/rich-text'
import { DateInput } from '@/components/ui/date-input'
import { Button } from '@/components/ui/button'
import { Combobox, MultiCombobox } from '@/components/ui/combobox'
import { Dialog } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, type Option } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { useActiveUsers, useDepartments, useSkills, useUser, type Person } from '@/features/directory/api'
import { ApiError, errorMessage } from '@/lib/api'
import { businessToday } from '@/lib/format'
import { humanize } from '@/lib/labels'
import { useSessionUser } from '@/lib/session'
import { getJob, useJobAction, useSaveJob } from './api'
import { jobFormSchema, toFormValues, toPayload, type JobFormValues } from './job-form-schema'
import { CURRENCIES, EMPLOYMENT_TYPES, PRIORITIES, type Job } from './types'

export function CreateJobPage() {
  return <JobForm job={null} onReload={() => undefined} />
}

export function EditJobPage() {
  const id = Number(useParams().id)
  // Read once per visit and never in the background: the form must keep the version it was filled from.
  const query = useQuery({
    queryKey: ['job-edit', id],
    queryFn: () => getJob(id),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  })
  if (query.error) {
    return (
      <div className="grid justify-items-center gap-3 py-24 text-center">
        <h1 className="text-lg font-semibold">Không mở được tin tuyển dụng này</h1>
        <p className="text-sm text-muted-foreground">{errorMessage(query.error)}</p>
        <Button asChild variant="outline">
          <Link to="/jobs">Về danh sách tin</Link>
        </Button>
      </div>
    )
  }
  if (!query.data) return <Skeleton className="mx-auto h-160 max-w-4xl" />
  if (query.data.status === 'CLOSED') return <Navigate to={`/jobs/${id}`} replace />
  return <JobForm key={query.dataUpdatedAt} job={query.data} onReload={() => query.refetch()} />
}

const toOptions = (values: readonly string[]): Option[] => values.map((value) => ({ value, label: humanize(value) }))
const named = (items: { id: number; name: string }[] = []): Option[] => items.map((item) => ({ value: String(item.id), label: item.name }))
const people = (items: Person[] = []): Option[] => items.map((item) => ({ value: String(item.id), label: `${item.fullName} — ${item.email}` }))

/** A saved value may be missing from the list (for example a manager who is no longer active): keep it visible. */
function withCurrent(options: Option[], current: Option | null): Option[] {
  return current && !options.some((option) => option.value === current.value) ? [current, ...options] : options
}

function JobForm({ job, onReload }: { job: Job | null; onReload: () => unknown }) {
  const navigate = useNavigate()
  const user = useSessionUser()
  const isAdmin = user?.role === 'ADMIN'
  const needsRecruiter = isAdmin && job === null
  const isDraft = job === null || job.status === 'DRAFT'
  const locked = job?.status === 'PUBLISHED'

  /** The job as last seen on the server; its version is sent with the next save. */
  const [saved, setSaved] = useState(job)
  const [stale, setStale] = useState(false)
  const submitting = useRef(false)

  const resolver: Resolver<JobFormValues> = (values, context, options) =>
    zodResolver(jobFormSchema({ complete: submitting.current || locked, needsRecruiter }))(values, context, options)
  const form = useForm<JobFormValues>({ resolver, defaultValues: toFormValues(job) })
  const { register, control, setError, formState } = form
  const { errors } = formState

  const departments = useDepartments()
  const skills = useSkills()
  const managers = useActiveUsers('HIRING_MANAGER')
  const recruiters = useActiveUsers('RECRUITER', needsRecruiter)
  const currentManager = useUser(job?.hiringManagerId ?? null)
  const recruiter = useUser(needsRecruiter ? null : (job?.recruiterId ?? user?.id ?? null))
  const listError = departments.error ?? skills.error ?? managers.error ?? recruiters.error

  const skillOptions = (job?.skills ?? []).reduce(
    (options, skill) => withCurrent(options, { value: String(skill.id), label: skill.name }),
    named(skills.data),
  )

  const save = useSaveJob()
  const action = useJobAction()

  const handleFailure = (error: unknown) => {
    // A 409 without a rule is the version check; the others name the business rule they break.
    if (error instanceof ApiError && error.status === 409 && !error.rule) return setStale(true)
    if (error instanceof ApiError) {
      for (const { field, message } of error.fieldErrors) {
        if (field in form.getValues()) setError(field as keyof JobFormValues, { message })
      }
    }
    toast.error(errorMessage(error))
  }

  const persist = async (values: JobFormValues) => {
    let result: Job
    try {
      result = await save.mutateAsync({ id: saved?.id ?? null, payload: toPayload(values, saved, isAdmin) })
    } catch (error) {
      return handleFailure(error)
    }
    setSaved(result)
    if (submitting.current) {
      try {
        const { message } = await action.mutateAsync({ id: result.id, action: 'submit' })
        toast.success(message ?? 'Đã gửi tin đi duyệt.')
      } catch (error) {
        toast.error(`Đã lưu bản nháp nhưng chưa gửi duyệt được: ${errorMessage(error)}`)
        return
      }
    } else {
      toast.success(isDraft ? 'Đã lưu bản nháp.' : 'Đã lưu thay đổi.')
    }
    await navigate(`/jobs/${result.id}`)
  }

  const submitAs = (forApproval: boolean) => {
    submitting.current = forApproval
    void form.handleSubmit(persist, () => toast.error('Hãy sửa các ô được tô đỏ.'))()
  }

  const busy = formState.isSubmitting
  const backTo = job ? `/jobs/${job.id}` : '/jobs'

  return (
    <form
      noValidate
      className="mx-auto grid max-w-4xl grid-cols-1 gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        submitAs(false)
      }}
    >
      <header className="grid gap-2">
        <Link to={backTo} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> {job ? 'Về tin tuyển dụng' : 'Về danh sách tin'}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{job ? 'Sửa tin tuyển dụng' : 'Tạo tin tuyển dụng'}</h1>
        {locked && (
          <p className="flex gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            <Lock className="size-4 shrink-0 translate-y-0.5" />
            Tin này đang được đăng. Hãy gỡ tin nếu muốn đổi tên công việc, phòng ban hoặc hình thức làm việc.
          </p>
        )}
        {listError && (
          <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
            Không tải được một số lựa chọn: {errorMessage(listError)}
          </p>
        )}
      </header>

      <Section title="Thông tin chung">
        <Field label="Tên công việc" required error={errors.title?.message} className="sm:col-span-2">
          {(field) => <Input {...field} {...register('title')} readOnly={locked} maxLength={200} placeholder="Ví dụ: Lập trình viên Java" />}
        </Field>
        <Controller
          control={control}
          name="departmentId"
          render={({ field }) => (
            <Field label="Phòng ban" required error={errors.departmentId?.message}>
              {(props) => (
                <Select
                  {...props}
                  disabled={locked}
                  value={field.value}
                  onValueChange={field.onChange}
                  placeholder="Chọn phòng ban"
                  options={withCurrent(
                    named(departments.data),
                    job?.department ? { value: String(job.department.id), label: job.department.name ?? `#${job.department.id}` } : null,
                  )}
                />
              )}
            </Field>
          )}
        />
        <Controller
          control={control}
          name="employmentType"
          render={({ field }) => (
            <Field label="Hình thức làm việc">
              {(props) => <Select {...props} disabled={locked} value={field.value} onValueChange={field.onChange} options={toOptions(EMPLOYMENT_TYPES)} />}
            </Field>
          )}
        />
        <Field label="Địa điểm" error={errors.location?.message}>
          {(field) => <Input {...field} {...register('location')} maxLength={200} placeholder="Ví dụ: TP. Hồ Chí Minh" />}
        </Field>
        <Field
          label="Số lượng cần tuyển"
          error={errors.positionsCount?.message}
          hint={job && job.hiredCount > 0 ? `Đã tuyển ${job.hiredCount}; tin tự đóng khi tuyển đủ người.` : undefined}
        >
          {(field) => <Input {...field} {...register('positionsCount')} type="number" min={1} max={99} />}
        </Field>
      </Section>

      <Section title="Mức lương">
        <Controller
          control={control}
          name="salaryCurrency"
          render={({ field }) => (
            <Field label="Loại tiền" className="sm:col-span-2 sm:max-w-40">
              {(props) => <Select {...props} value={field.value} onValueChange={field.onChange} options={CURRENCIES.map((value) => ({ value, label: value }))} />}
            </Field>
          )}
        />
        <Field label="Lương tối thiểu" error={errors.salaryMin?.message}>
          {(field) => <Input {...field} {...register('salaryMin')} inputMode="decimal" />}
        </Field>
        <Field label="Lương tối đa" error={errors.salaryMax?.message}>
          {(field) => <Input {...field} {...register('salaryMax')} inputMode="decimal" />}
        </Field>
      </Section>

      <Section title="Nội dung công việc">
        <Controller
          control={control}
          name="description"
          render={({ field }) => (
            <Field label="Mô tả công việc" required error={errors.description?.message} className="sm:col-span-2">
              {(props) => <RichTextEditor {...props} value={field.value} onChange={field.onChange} onBlur={field.onBlur} />}
            </Field>
          )}
        />
        <Controller
          control={control}
          name="skillIds"
          render={({ field }) => (
            <Field label="Kỹ năng bắt buộc" required error={errors.skillIds?.message} className="sm:col-span-2">
              {(props) => <SkillPicker {...props} options={skillOptions} values={field.value} onValuesChange={field.onChange} />}
            </Field>
          )}
        />
        <Controller
          control={control}
          name="preferredSkillIds"
          render={({ field }) => (
            <Field label="Kỹ năng ưu tiên" hint="Giúp tăng độ phù hợp nhưng không bắt buộc." error={errors.preferredSkillIds?.message} className="sm:col-span-2">
              {(props) => <SkillPicker {...props} options={skillOptions} values={field.value} onValuesChange={field.onChange} />}
            </Field>
          )}
        />
        <Field label="Số năm kinh nghiệm tối thiểu" error={errors.minExperienceYears?.message}>
          {(field) => <Input {...field} {...register('minExperienceYears')} type="number" min={0} max={30} />}
        </Field>
      </Section>

      <Section title="Người phụ trách">
        <Controller
          control={control}
          name="hiringManagerId"
          render={({ field }) => (
            <Field label="Trưởng bộ phận" required error={errors.hiringManagerId?.message}>
              {(props) => (
                <Combobox
                  {...props}
                  value={field.value}
                  onValueChange={field.onChange}
                  options={withCurrent(people(managers.data), currentManager.data ? people([currentManager.data])[0] : null)}
                  placeholder="Chọn trưởng bộ phận"
                  searchPlaceholder="Tìm theo tên hoặc email..."
                  emptyText="Không có trưởng bộ phận nào đang hoạt động."
                />
              )}
            </Field>
          )}
        />
        {needsRecruiter ? (
          <Controller
            control={control}
            name="recruiterId"
            render={({ field }) => (
              <Field label="Nhân viên tuyển dụng phụ trách" required error={errors.recruiterId?.message}>
                {(props) => (
                  <Combobox
                    {...props}
                    value={field.value}
                    onValueChange={field.onChange}
                    options={people(recruiters.data)}
                    placeholder="Chọn nhân viên tuyển dụng"
                    searchPlaceholder="Tìm theo tên hoặc email..."
                    emptyText="Không có nhân viên tuyển dụng nào đang hoạt động."
                  />
                )}
              </Field>
            )}
          />
        ) : (
          <Field label="Nhân viên tuyển dụng phụ trách">
            {(field) => <Input {...field} readOnly value={recruiter.data?.fullName ?? ''} />}
          </Field>
        )}
      </Section>

      <Section title="Cài đặt đăng tin">
        <Field label="Hạn nộp đơn" error={errors.deadline?.message}>
          {(field) => (
            <Controller name="deadline" control={control} render={({ field: { value, onChange, onBlur } }) => <DateInput {...field} min={businessToday()} value={value} onChange={onChange} onBlur={onBlur} />} />
          )}
        </Field>
        <Controller
          control={control}
          name="priority"
          render={({ field }) => (
            <Field label="Mức ưu tiên">
              {(props) => <Select {...props} value={field.value} onValueChange={field.onChange} options={toOptions(PRIORITIES)} />}
            </Field>
          )}
        />
        <Controller
          control={control}
          name="requiresApproval"
          render={({ field }) => (
            <Field label="Cần duyệt" hint="Trưởng bộ phận phải duyệt trước khi đăng" className="sm:col-span-2">
              {({ id, ...props }) => <Switch id={id} aria-describedby={props['aria-describedby']} checked={field.value} onCheckedChange={field.onChange} />}
            </Field>
          )}
        />
      </Section>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap justify-end gap-2 border-t bg-background/90 px-4 py-3 backdrop-blur sm:mx-0 sm:px-0">
        <Button asChild variant="outline" className="mr-auto">
          <Link to={backTo}>Hủy</Link>
        </Button>
        <Button type="submit" variant={isDraft ? 'outline-primary' : 'default'} disabled={busy}>
          {isDraft ? 'Lưu bản nháp' : 'Lưu thay đổi'}
        </Button>
        {isDraft && (
          <Button disabled={busy} onClick={() => submitAs(true)}>
            Lưu và gửi duyệt
          </Button>
        )}
      </div>

      <Dialog
        open={stale}
        onOpenChange={setStale}
        title="Có người vừa sửa tin này"
        description="Một người khác đã lưu tin sau khi bạn mở, nên thay đổi của bạn chưa được lưu. Hãy tải bản mới nhất rồi sửa lại."
        footer={
          <>
            <Button variant="outline" onClick={() => setStale(false)}>
              Tạm giữ nội dung của tôi
            </Button>
            <Button onClick={onReload}>Tải bản mới nhất</Button>
          </>
        }
      />
    </form>
  )
}

type SkillPickerProps = Omit<ComponentProps<typeof MultiCombobox>, 'placeholder' | 'searchPlaceholder' | 'emptyText'>

const SkillPicker = (props: SkillPickerProps) => (
  <MultiCombobox {...props} placeholder="Thêm kỹ năng" searchPlaceholder="Tìm kỹ năng..." emptyText="Không có kỹ năng phù hợp." />
)

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-4 rounded-xl border bg-card p-5 shadow-xs sm:grid-cols-2 sm:p-6">
      <h2 className="font-semibold sm:col-span-2">{title}</h2>
      {children}
    </section>
  )
}
