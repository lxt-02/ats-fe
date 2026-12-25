import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Lock } from 'lucide-react'
import { useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { Controller, useForm, type Resolver } from 'react-hook-form'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { RichTextEditor } from '@/components/rich-text'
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
import { businessToday, humanize } from '@/lib/format'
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
        <h1 className="text-lg font-semibold">This job could not be opened</h1>
        <p className="text-sm text-muted-foreground">{errorMessage(query.error)}</p>
        <Button asChild variant="outline">
          <Link to="/jobs">Back to jobs</Link>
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
        toast.success(message ?? 'Job submitted.')
      } catch (error) {
        toast.error(`Saved as a draft, but not submitted: ${errorMessage(error)}`)
        return
      }
    } else {
      toast.success(isDraft ? 'Draft saved.' : 'Changes saved.')
    }
    await navigate(`/jobs/${result.id}`)
  }

  const submitAs = (forApproval: boolean) => {
    submitting.current = forApproval
    void form.handleSubmit(persist, () => toast.error('Please correct the highlighted fields.'))()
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
          <ArrowLeft className="size-4" /> {job ? 'Back to job' : 'Back to jobs'}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{job ? 'Edit job requisition' : 'Create job requisition'}</h1>
        {locked && (
          <p className="flex gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            <Lock className="size-4 shrink-0 translate-y-0.5" />
            This job is published. Unpublish it to change the title, department or employment type.
          </p>
        )}
        {listError && (
          <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
            Some choices could not be loaded: {errorMessage(listError)}
          </p>
        )}
      </header>

      <Section title="Basic information">
        <Field label="Job title" required error={errors.title?.message} className="sm:col-span-2">
          {(field) => <Input {...field} {...register('title')} readOnly={locked} maxLength={200} placeholder="e.g. Senior Java Developer" />}
        </Field>
        <Controller
          control={control}
          name="departmentId"
          render={({ field }) => (
            <Field label="Department" required error={errors.departmentId?.message}>
              {(props) => (
                <Select
                  {...props}
                  disabled={locked}
                  value={field.value}
                  onValueChange={field.onChange}
                  placeholder="Choose a department"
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
            <Field label="Employment type">
              {(props) => <Select {...props} disabled={locked} value={field.value} onValueChange={field.onChange} options={toOptions(EMPLOYMENT_TYPES)} />}
            </Field>
          )}
        />
        <Field label="Location" error={errors.location?.message}>
          {(field) => <Input {...field} {...register('location')} maxLength={200} placeholder="e.g. Ho Chi Minh City, Vietnam" />}
        </Field>
        <Field
          label="Number of positions"
          error={errors.positionsCount?.message}
          hint={job && job.hiredCount > 0 ? `${job.hiredCount} already hired; the job closes when every position is filled.` : undefined}
        >
          {(field) => <Input {...field} {...register('positionsCount')} type="number" min={1} max={99} />}
        </Field>
      </Section>

      <Section title="Compensation">
        <Controller
          control={control}
          name="salaryCurrency"
          render={({ field }) => (
            <Field label="Currency" className="sm:col-span-2 sm:max-w-40">
              {(props) => <Select {...props} value={field.value} onValueChange={field.onChange} options={CURRENCIES.map((value) => ({ value, label: value }))} />}
            </Field>
          )}
        />
        <Field label="Minimum salary" error={errors.salaryMin?.message}>
          {(field) => <Input {...field} {...register('salaryMin')} inputMode="decimal" />}
        </Field>
        <Field label="Maximum salary" error={errors.salaryMax?.message}>
          {(field) => <Input {...field} {...register('salaryMax')} inputMode="decimal" />}
        </Field>
      </Section>

      <Section title="Job details">
        <Controller
          control={control}
          name="description"
          render={({ field }) => (
            <Field label="Job description" required error={errors.description?.message} className="sm:col-span-2">
              {(props) => <RichTextEditor {...props} value={field.value} onChange={field.onChange} onBlur={field.onBlur} />}
            </Field>
          )}
        />
        <Controller
          control={control}
          name="skillIds"
          render={({ field }) => (
            <Field label="Required skills" required error={errors.skillIds?.message} className="sm:col-span-2">
              {(props) => <SkillPicker {...props} options={skillOptions} values={field.value} onValuesChange={field.onChange} />}
            </Field>
          )}
        />
        <Controller
          control={control}
          name="preferredSkillIds"
          render={({ field }) => (
            <Field label="Preferred skills" hint="Raise the match score, but are not needed." error={errors.preferredSkillIds?.message} className="sm:col-span-2">
              {(props) => <SkillPicker {...props} options={skillOptions} values={field.value} onValuesChange={field.onChange} />}
            </Field>
          )}
        />
        <Field label="Minimum years of experience" error={errors.minExperienceYears?.message}>
          {(field) => <Input {...field} {...register('minExperienceYears')} type="number" min={0} max={30} />}
        </Field>
      </Section>

      <Section title="Hiring team">
        <Controller
          control={control}
          name="hiringManagerId"
          render={({ field }) => (
            <Field label="Hiring manager" required error={errors.hiringManagerId?.message}>
              {(props) => (
                <Combobox
                  {...props}
                  value={field.value}
                  onValueChange={field.onChange}
                  options={withCurrent(people(managers.data), currentManager.data ? people([currentManager.data])[0] : null)}
                  placeholder="Choose a hiring manager"
                  searchPlaceholder="Search by name or email..."
                  emptyText="No active hiring manager found."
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
              <Field label="Assigned recruiter" required error={errors.recruiterId?.message}>
                {(props) => (
                  <Combobox
                    {...props}
                    value={field.value}
                    onValueChange={field.onChange}
                    options={people(recruiters.data)}
                    placeholder="Choose a recruiter"
                    searchPlaceholder="Search by name or email..."
                    emptyText="No active recruiter found."
                  />
                )}
              </Field>
            )}
          />
        ) : (
          <Field label="Assigned recruiter">
            {(field) => <Input {...field} readOnly value={recruiter.data?.fullName ?? ''} />}
          </Field>
        )}
      </Section>

      <Section title="Publication settings">
        <Field label="Application deadline" error={errors.deadline?.message}>
          {(field) => <Input {...field} {...register('deadline')} type="date" min={businessToday()} />}
        </Field>
        <Controller
          control={control}
          name="priority"
          render={({ field }) => (
            <Field label="Priority">
              {(props) => <Select {...props} value={field.value} onValueChange={field.onChange} options={toOptions(PRIORITIES)} />}
            </Field>
          )}
        />
        <Controller
          control={control}
          name="requiresApproval"
          render={({ field }) => (
            <Field label="Approval required" hint="Hiring manager must approve before publishing" className="sm:col-span-2">
              {({ id, ...props }) => <Switch id={id} aria-describedby={props['aria-describedby']} checked={field.value} onCheckedChange={field.onChange} />}
            </Field>
          )}
        />
      </Section>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap justify-end gap-2 border-t bg-background/90 px-4 py-3 backdrop-blur sm:mx-0 sm:px-0">
        <Button asChild variant="outline" className="mr-auto">
          <Link to={backTo}>Cancel</Link>
        </Button>
        <Button type="submit" variant={isDraft ? 'outline-primary' : 'default'} disabled={busy}>
          {isDraft ? 'Save draft' : 'Save changes'}
        </Button>
        {isDraft && (
          <Button disabled={busy} onClick={() => submitAs(true)}>
            Save & submit
          </Button>
        )}
      </div>

      <Dialog
        open={stale}
        onOpenChange={setStale}
        title="Someone else changed this job"
        description="It was saved by another person after you opened it, so your changes were not saved. Load the latest version, then make your changes again."
        footer={
          <>
            <Button variant="outline" onClick={() => setStale(false)}>
              Keep my text for now
            </Button>
            <Button onClick={onReload}>Load latest version</Button>
          </>
        }
      />
    </form>
  )
}

type SkillPickerProps = Omit<ComponentProps<typeof MultiCombobox>, 'placeholder' | 'searchPlaceholder' | 'emptyText'>

const SkillPicker = (props: SkillPickerProps) => (
  <MultiCombobox {...props} placeholder="Add skills" searchPlaceholder="Search skills..." emptyText="No matching skill." />
)

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-4 rounded-xl border bg-card p-5 shadow-xs sm:grid-cols-2 sm:p-6">
      <h2 className="font-semibold sm:col-span-2">{title}</h2>
      {children}
    </section>
  )
}
