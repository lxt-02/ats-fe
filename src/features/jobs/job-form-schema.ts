import { z } from 'zod'
import { businessToday } from '@/lib/format'
import { CURRENCIES, EMPLOYMENT_TYPES, PRIORITIES, type Job, type JobPayload } from './types'

const money = z.string().regex(/^(\d{1,13}(\.\d{1,2})?)?$/, 'Enter a number with up to 2 decimal places')

/** Every control holds a string, so the form never switches between empty and numeric values. */
const fields = z.object({
  title: z.string().trim().min(1, 'Job title is required').max(200, 'At most 200 characters'),
  departmentId: z.string(),
  employmentType: z.enum(EMPLOYMENT_TYPES),
  location: z.string().max(200, 'At most 200 characters'),
  positionsCount: z.string().regex(/^[1-9]\d?$/, 'Enter a number between 1 and 99'),
  salaryMin: money,
  salaryMax: money,
  salaryCurrency: z.enum(CURRENCIES),
  description: z.string().max(50_000, 'At most 50,000 characters including formatting'),
  skillIds: z.array(z.string()),
  preferredSkillIds: z.array(z.string()),
  minExperienceYears: z.string().regex(/^([0-9]|[12][0-9]|30)?$/, 'Enter a whole number between 0 and 30'),
  hiringManagerId: z.string(),
  recruiterId: z.string(),
  deadline: z.string(),
  priority: z.enum(PRIORITIES),
  requiresApproval: z.boolean(),
})

export type JobFormValues = z.infer<typeof fields>

interface SchemaOptions {
  /** Saving a draft only needs a title; submitting, or editing a published job, needs every required field. */
  complete: boolean
  /** Admins choose the recruiter when they create a job. */
  needsRecruiter: boolean
}

export function jobFormSchema({ complete, needsRecruiter }: SchemaOptions) {
  return fields.superRefine((values, context) => {
    const fail = (path: keyof JobFormValues, message: string) => context.addIssue({ code: 'custom', path: [path], message })
    if (values.salaryMin && values.salaryMax && Number(values.salaryMax) < Number(values.salaryMin)) {
      fail('salaryMax', 'Must be greater than or equal to the minimum salary')
    }
    if (values.deadline && values.deadline < businessToday()) fail('deadline', 'Must be today or later')
    if (values.preferredSkillIds.some((id) => values.skillIds.includes(id))) fail('preferredSkillIds', 'A skill is either required or preferred, not both')
    if (needsRecruiter && !values.recruiterId) fail('recruiterId', 'Choose the recruiter in charge')
    if (complete) {
      if (!values.departmentId) fail('departmentId', 'Department is required')
      if (!values.description) fail('description', 'Job description is required')
      if (values.skillIds.length === 0) fail('skillIds', 'Add at least one skill')
      if (!values.hiringManagerId) fail('hiringManagerId', 'Hiring manager is required')
    }
  })
}

const skillIds = (job: Job | null, level: Job['skills'][number]['level']) => (job?.skills ?? []).filter((skill) => skill.level === level).map((skill) => String(skill.id))

export function toFormValues(job: Job | null): JobFormValues {
  return {
    title: job?.title ?? '',
    departmentId: job?.department?.id.toString() ?? '',
    employmentType: job?.employmentType ?? 'FULL_TIME',
    location: job?.location ?? '',
    positionsCount: String(job?.positionsCount ?? 1),
    salaryMin: job?.salaryMin?.toString() ?? '',
    salaryMax: job?.salaryMax?.toString() ?? '',
    salaryCurrency: job?.salaryCurrency ?? 'VND',
    description: job?.description ?? '',
    skillIds: skillIds(job, 'REQUIRED'),
    preferredSkillIds: skillIds(job, 'PREFERRED'),
    minExperienceYears: job?.minExperienceYears?.toString() ?? '',
    hiringManagerId: job?.hiringManagerId?.toString() ?? '',
    recruiterId: job?.recruiterId.toString() ?? '',
    deadline: job?.deadline ?? '',
    priority: job?.priority ?? 'NORMAL',
    requiresApproval: job?.requiresApproval ?? true,
  }
}

const numberOrNull = (value: string) => (value === '' ? null : Number(value))

/**
 * `opened` is the job the form was filled from: its version goes back to the server, which answers 409 if
 * somebody saved in between. Its UTM values are passed through because PUT replaces every field.
 */
export function toPayload(values: JobFormValues, opened: Job | null, isAdmin: boolean): JobPayload {
  return {
    title: values.title.trim(),
    departmentId: numberOrNull(values.departmentId),
    employmentType: values.employmentType,
    location: values.location.trim() || null,
    positionsCount: Number(values.positionsCount),
    salaryMin: numberOrNull(values.salaryMin),
    salaryMax: numberOrNull(values.salaryMax),
    salaryCurrency: values.salaryCurrency,
    description: values.description || null,
    // Every skill of the job; the backend counts those not listed as preferred as required.
    skillIds: [...values.skillIds, ...values.preferredSkillIds].map(Number),
    preferredSkillIds: values.preferredSkillIds.map(Number),
    minExperienceYears: numberOrNull(values.minExperienceYears),
    hiringManagerId: numberOrNull(values.hiringManagerId),
    deadline: values.deadline || null,
    priority: values.priority,
    requiresApproval: values.requiresApproval,
    utmSource: opened?.utmSource ?? null,
    utmMedium: opened?.utmMedium ?? null,
    ...(opened ? { version: opened.version } : isAdmin && { recruiterId: Number(values.recruiterId) }),
  }
}
