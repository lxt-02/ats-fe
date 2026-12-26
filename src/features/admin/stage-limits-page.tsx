import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { DateInput, TimeInput } from '@/components/ui/date-input'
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
import { humanize } from '@/lib/labels'
import { toastError } from '@/lib/use-write'

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY']
const CONTACTS = [
  { value: 'HIRING_MANAGER', label: 'Trưởng bộ phận' },
  { value: 'HR_DIRECTOR', label: 'Giám đốc nhân sự' },
]

/** UC-04.8 */
export function StageLimitsPage() {
  return (
    <>
      <PageHeader title="Thời hạn từng bước" description="Số giờ làm việc tối đa một đơn được ở mỗi bước. Người phụ trách được nhắc khi hết 80% và 100% thời hạn, người liên hệ được báo sau đó 8 giờ làm việc." />
      <Loaded query={useSlaSettings()} noun="cài đặt">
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
          { onSuccess: () => toast.success('Đã lưu thời hạn từng bước.'), onError: toastError },
        )
      }}
    >
      <Panel title="Thời hạn">
        <ul className="grid gap-4 text-sm">
          {stages.map((item, index) => (
            <li key={item.stage} className="flex flex-wrap items-center gap-3">
              <Switch aria-label={`Thời hạn của ${STAGES[item.stage]}`} checked={item.enabled} onCheckedChange={(enabled) => setStages(replace(stages, index, { enabled }))} />
              <div className="w-44">
                <p className="font-medium">{STAGES[item.stage]}</p>
                {item.owner && <p className="text-xs text-muted-foreground">Phụ trách: {humanize(item.owner)}</p>}
              </div>
              <div className="w-24">
                <Input
                  aria-label={`Số giờ ở ${STAGES[item.stage]}`}
                  type="number"
                  min={1}
                  max={400}
                  required
                  disabled={!item.enabled}
                  value={item.limitHours || ''}
                  onChange={(event) => setStages(replace(stages, index, { limitHours: event.target.valueAsNumber || 0 }))}
                />
              </div>
              <span>giờ, sau đó báo</span>
              <div className="w-44">
                <Select
                  aria-label={`Người liên hệ của ${STAGES[item.stage]}`}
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
      <Panel title="Giờ làm việc (giờ Việt Nam)">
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
                <TimeInput aria-label={`Ca ${index + 1} từ`} required value={period.start} onChange={(value) => setHours(replace(hours, index, { start: value }))} />
              </div>
              đến
              <div className="max-w-32 min-w-0 flex-1">
                <TimeInput aria-label={`Ca ${index + 1} đến`} required value={period.end} onChange={(value) => setHours(replace(hours, index, { end: value }))} />
              </div>
              {hours.length > 1 && <Remove label={`Bỏ ca ${index + 1}`} onClick={() => setHours(hours.toSpliced(index, 1))} />}
            </li>
          ))}
        </ul>
        <Button variant="outline" size="sm" className="justify-self-start" onClick={() => setHours([...hours, { start: '', end: '' }])}>
          <Plus /> Thêm ca
        </Button>
      </Panel>
      <Panel title="Ngày nghỉ lễ">
        <ul className="grid gap-3">
          {holidays.map((holiday, index) => (
            <li key={index} className="flex items-center gap-3">
              <div className="w-36">
                <DateInput aria-label={`Ngày của kỳ nghỉ ${index + 1}`} required value={holiday.date} onChange={(value) => setHolidays(replace(holidays, index, { date: value }))} />
              </div>
              <div className="flex-1">
                <Input aria-label={`Tên của kỳ nghỉ ${index + 1}`} required maxLength={100} value={holiday.name} onChange={(event) => setHolidays(replace(holidays, index, { name: event.target.value }))} />
              </div>
              <Remove label={`Bỏ ${holiday.name || `kỳ nghỉ ${index + 1}`}`} onClick={() => setHolidays(holidays.toSpliced(index, 1))} />
            </li>
          ))}
        </ul>
        <Button variant="outline" size="sm" className="justify-self-start" onClick={() => setHolidays([...holidays, { date: '', name: '' }])}>
          <Plus /> Thêm ngày nghỉ
        </Button>
      </Panel>
      <Button type="submit" className="justify-self-start" loading={save.isPending} disabled={days.length === 0}>
        Lưu
      </Button>
    </form>
  )
}

const Remove = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <Button size="icon" variant="ghost" aria-label={label} onClick={onClick}>
    <X />
  </Button>
)
