import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { MultiCombobox } from '@/components/ui/combobox'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { useSkills } from '@/features/directory/api'
import { errorMessage } from '@/lib/api'
import { useUpdateCandidate, type Candidate } from './api'

const schema = z.object({
  fullName: z.string().trim().max(255, 'At most 255 characters'),
  email: z.string().trim().pipe(z.union([z.literal(''), z.email()], 'Please enter a valid email address.')),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?[0-9][0-9 .-]{7,18}[0-9])?$/, 'Please enter a valid phone number.'),
  skillIds: z.array(z.string()),
  experienceYears: z.string().regex(/^([1-5]?\d(\.\d)?|60(\.0)?)?$/, 'Enter a number between 0 and 60, with at most one decimal'),
})
type ProfileValues = z.infer<typeof schema>

export function ProfileForm({ candidate, onDone }: { candidate: Candidate; onDone: () => void }) {
  const skills = useSkills()
  const update = useUpdateCandidate()
  const { register, control, handleSubmit, formState } = useForm<ProfileValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: candidate.fullName ?? '',
      email: candidate.email ?? '',
      phone: candidate.phone ?? '',
      skillIds: candidate.skills.map((skill) => String(skill.id)),
      experienceYears: candidate.experienceYears?.toString() ?? '',
    },
  })
  const { errors } = formState
  const submit = (values: ProfileValues) =>
    update.mutate(
      {
        id: candidate.id,
        fullName: values.fullName || null,
        email: values.email || null,
        phone: values.phone || null,
        skillIds: values.skillIds.map(Number),
        experienceYears: values.experienceYears === '' ? null : Number(values.experienceYears),
      },
      {
        onSuccess: () => {
          toast.success('Profile saved.')
          onDone()
        },
        onError: (error) => toast.error(errorMessage(error)),
      },
    )
  return (
    <Panel title="Edit profile">
      <form noValidate onSubmit={handleSubmit(submit)} className="grid grid-cols-1 gap-4">
        <Field label="Full name" error={errors.fullName?.message}>
          {(field) => <Input {...field} {...register('fullName')} />}
        </Field>
        <Field label="Email address" error={errors.email?.message}>
          {(field) => <Input {...field} {...register('email')} type="email" />}
        </Field>
        <Field label="Phone number" error={errors.phone?.message}>
          {(field) => <Input {...field} {...register('phone')} type="tel" />}
        </Field>
        <Controller
          control={control}
          name="skillIds"
          render={({ field }) => (
            <Field label="Skills">
              {(props) => (
                <MultiCombobox
                  {...props}
                  values={field.value}
                  onValuesChange={field.onChange}
                  options={(skills.data ?? candidate.skills).map((skill) => ({ value: String(skill.id), label: skill.name }))}
                  placeholder="Add skills"
                  searchPlaceholder="Search skills..."
                  emptyText="No matching skill."
                />
              )}
            </Field>
          )}
        />
        <Field label="Years of experience" hint="Read from the CV; used for the match score." error={errors.experienceYears?.message}>
          {(field) => <Input {...field} {...register('experienceYears')} inputMode="decimal" />}
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" loading={update.isPending}>
            Confirm & save profile
          </Button>
        </div>
      </form>
    </Panel>
  )
}
