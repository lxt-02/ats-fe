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
  fullName: z.string().trim().max(255, 'Tối đa 255 ký tự'),
  email: z.string().trim().pipe(z.union([z.literal(''), z.email()], 'Địa chỉ email không hợp lệ.')),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?[0-9][0-9 .-]{7,18}[0-9])?$/, 'Số điện thoại không hợp lệ.'),
  skillIds: z.array(z.string()),
  experienceYears: z.string().regex(/^([1-5]?\d(\.\d)?|60(\.0)?)?$/, 'Nhập một số từ 0 đến 60, tối đa một chữ số thập phân'),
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
          toast.success('Đã lưu hồ sơ.')
          onDone()
        },
        onError: (error) => toast.error(errorMessage(error)),
      },
    )
  return (
    <Panel title="Sửa hồ sơ">
      <form noValidate onSubmit={handleSubmit(submit)} className="grid grid-cols-1 gap-4">
        <Field label="Họ và tên" error={errors.fullName?.message}>
          {(field) => <Input {...field} {...register('fullName')} />}
        </Field>
        <Field label="Địa chỉ email" error={errors.email?.message}>
          {(field) => <Input {...field} {...register('email')} type="email" />}
        </Field>
        <Field label="Số điện thoại" error={errors.phone?.message}>
          {(field) => <Input {...field} {...register('phone')} type="tel" />}
        </Field>
        <Controller
          control={control}
          name="skillIds"
          render={({ field }) => (
            <Field label="Kỹ năng">
              {(props) => (
                <MultiCombobox
                  {...props}
                  values={field.value}
                  onValuesChange={field.onChange}
                  options={(skills.data ?? candidate.skills).map((skill) => ({ value: String(skill.id), label: skill.name }))}
                  placeholder="Thêm kỹ năng"
                  searchPlaceholder="Tìm kỹ năng..."
                  emptyText="Không có kỹ năng phù hợp."
                />
              )}
            </Field>
          )}
        />
        <Field label="Số năm kinh nghiệm" hint="Đọc từ CV; dùng để tính độ phù hợp." error={errors.experienceYears?.message}>
          {(field) => <Input {...field} {...register('experienceYears')} inputMode="decimal" />}
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onDone}>
            Hủy
          </Button>
          <Button type="submit" loading={update.isPending}>
            Xác nhận và lưu
          </Button>
        </div>
      </form>
    </Panel>
  )
}
