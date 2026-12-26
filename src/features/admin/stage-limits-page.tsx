import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CheckboxField } from '@/components/ui/checkbox-field'
import { Input } from '@/components/ui/input'
import { Loaded } from '@/components/ui/loaded'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { Select } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { STAGES } from '@/features/pipeline/types'
import { useSaveSlaSettings, useSlaSettings, type SlaRole, type SlaSettings } from '@/features/sla/api'
import { humanize } from '@/lib/format'
import { toastError } from '@/lib/use-write'

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY']
const CONTACTS = [
  { value: 'HIRING_MANAGER', label: 'Hiring manager' },
  { value: 'HR_DIRECTOR', label: 'HR director' },
]

/** UC-04.8 */
export function StageLimitsPage() {
  return (
    <>
      <PageHeader title="Stage time limits" description="How long an application may stay in a stage, in working hours. The owner is reminded at 80% and 100%, the contact 8 working hours later." />
      <Loaded query={useSlaSettings()} noun="settings">
        {(settings) => <LimitsForm settings={settings} />}
      </Loaded>
    </>
  )
}

const replace = <T,>(items: T[], index: number, change: Partial<T>) => items.map((item, position) => (position === index ? { ...item, ...change } : item))

function LimitsForm({ settings }: { settings: SlaSettings }) {
  const [stages, setStages] = useState(settings.stages)
  const [days, setDays] = useState(settings.workingDays)
  const [hours, setHours] = useState(settings.workingHours.map(({ start, end }) => ({ start: start.slice(0, 5), end: end.slice(0, 5) })))
  const [holidays, setHolidays] = useState(Object.entries(settings.holidays).toSorted().map(([date, name]) => ({ date, name })))
  const save = useSaveSlaSettings()

  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate(
          {
            stages: stages.map(({ stage, limitHours, enabled, escalationContact }) => ({ stage, limitHours, enabled, escalationContact })),
            workingDays: days,
            workingHours: hours,
            holidays: Object.fromEntries(holidays.map(({ date, name }) => [date, name.trim()])),
          },
          { onSuccess: () => toast.success('Stage time limits saved.'), onError: toastError },
        )
      }}
    >
      <Panel title="Limits">
        <ul className="grid gap-4 text-sm">
          {stages.map((item, index) => (
            <li key={item.stage} className="flex flex-wrap items-center gap-3">
              <Switch aria-label={`Limit for ${STAGES[item.stage]}`} checked={item.enabled} onCheckedChange={(enabled) => setStages(replace(stages, index, { enabled }))} />
              <div className="w-44">
                <p className="font-medium">{STAGES[item.stage]}</p>
                {item.owner && <p className="text-xs text-muted-foreground">Owner: {humanize(item.owner)}</p>}
              </div>
              <div className="w-24">
                <Input
                  aria-label={`Hours in ${STAGES[item.stage]}`}
                  type="number"
                  min={1}
                  max={400}
                  required
                  disabled={!item.enabled}
                  value={item.limitHours || ''}
                  onChange={(event) => setStages(replace(stages, index, { limitHours: event.target.valueAsNumber || 0 }))}
                />
              </div>
              <span>hours, then</span>
              <div className="w-44">
                <Select
                  aria-label={`Contact for ${STAGES[item.stage]}`}
                  disabled={!item.enabled}
                  value={item.escalationContact}
                  onValueChange={(value) => setStages(replace(stages, index, { escalationContact: value as SlaRole }))}
                  options={CONTACTS}
                />
              </div>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Working time (GMT+7)">
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          {DAYS.map((day) => (
            <CheckboxField
              key={day}
              label={humanize(day)}
              checked={days.includes(day)}
              onCheckedChange={(checked) => setDays(checked ? DAYS.filter((item) => item === day || days.includes(item)) : days.filter((item) => item !== day))}
            />
          ))}
        </div>
        <ul className="grid gap-3 text-sm">
          {hours.map((period, index) => (
            <li key={index} className="flex items-center gap-3">
              <div className="max-w-32 min-w-0 flex-1">
                <Input aria-label={`Period ${index + 1} from`} type="time" required value={period.start} onChange={(event) => setHours(replace(hours, index, { start: event.target.value }))} />
              </div>
              to
              <div className="max-w-32 min-w-0 flex-1">
                <Input aria-label={`Period ${index + 1} until`} type="time" required value={period.end} onChange={(event) => setHours(replace(hours, index, { end: event.target.value }))} />
              </div>
              {hours.length > 1 && <Remove label={`Remove period ${index + 1}`} onClick={() => setHours(hours.toSpliced(index, 1))} />}
            </li>
          ))}
        </ul>
        <Button variant="outline" size="sm" className="justify-self-start" onClick={() => setHours([...hours, { start: '', end: '' }])}>
          <Plus /> Add period
        </Button>
      </Panel>
      <Panel title="Public holidays">
        <ul className="grid gap-3">
          {holidays.map((holiday, index) => (
            <li key={index} className="flex items-center gap-3">
              <div className="w-36">
                <Input aria-label={`Date of holiday ${index + 1}`} type="date" required value={holiday.date} onChange={(event) => setHolidays(replace(holidays, index, { date: event.target.value }))} />
              </div>
              <div className="flex-1">
                <Input aria-label={`Name of holiday ${index + 1}`} required maxLength={100} value={holiday.name} onChange={(event) => setHolidays(replace(holidays, index, { name: event.target.value }))} />
              </div>
              <Remove label={`Remove ${holiday.name || `holiday ${index + 1}`}`} onClick={() => setHolidays(holidays.toSpliced(index, 1))} />
            </li>
          ))}
        </ul>
        <Button variant="outline" size="sm" className="justify-self-start" onClick={() => setHolidays([...holidays, { date: '', name: '' }])}>
          <Plus /> Add holiday
        </Button>
      </Panel>
      <Button type="submit" className="justify-self-start" loading={save.isPending} disabled={days.length === 0}>
        Save
      </Button>
    </form>
  )
}

const Remove = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <Button size="icon" variant="ghost" aria-label={label} onClick={onClick}>
    <X />
  </Button>
)
