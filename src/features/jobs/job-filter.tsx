import { Combobox } from '@/components/ui/combobox'
import { Field } from '@/components/ui/field'
import { useJobOptions } from './api'

const ALL = 'all'

interface JobFilterProps {
  value: string
  onChange: (value: string) => void
  /** Without it a job has to be chosen. */
  allLabel?: string
}

export function JobFilter({ value, onChange, allLabel }: JobFilterProps) {
  const jobs = useJobOptions()
  const options = (jobs.data ?? []).map((job) => ({ value: String(job.id), label: job.title }))
  return (
    <Field label="Tin tuyển dụng" className="min-w-0">
      {(control) => (
      <Combobox
        {...control}
        value={value || (allLabel ? ALL : '')}
        onValueChange={(next) => onChange(next === ALL ? '' : next)}
        options={allLabel ? [{ value: ALL, label: allLabel }, ...options] : options}
        placeholder="Chọn tin tuyển dụng"
        searchPlaceholder="Tìm tin tuyển dụng..."
        emptyText="Không tìm thấy tin tuyển dụng."
      />
      )}
    </Field>
  )
}
