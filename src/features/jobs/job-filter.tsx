import { Combobox } from '@/components/ui/combobox'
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
    <div className="w-64">
      <Combobox
        aria-label="Job"
        value={value || (allLabel ? ALL : '')}
        onValueChange={(next) => onChange(next === ALL ? '' : next)}
        options={allLabel ? [{ value: ALL, label: allLabel }, ...options] : options}
        placeholder="Choose a job"
        searchPlaceholder="Search jobs..."
        emptyText="No job found."
      />
    </div>
  )
}
