import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { FilterBar } from '@/components/ui/filter-bar'
import { DateInput, TimeInput } from '@/components/ui/date-input'
import { Badge, type Tone } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useUser } from '@/features/directory/api'
import { openLocalEmailLink } from '@/features/auth/local-email-link'
import { useJob, useJobOptions } from '@/features/jobs/api'
import { JobFilter } from '@/features/jobs/job-filter'
import { useBoard } from '@/features/pipeline/api'
import type { Round } from '@/features/pipeline/types'
import { errorMessage } from '@/lib/api'
import { businessToday, formatDate, formatDateTime, formatTime, toBusinessDate } from '@/lib/format'
import { humanize } from '@/lib/labels'
import { useUrlFilters } from '@/lib/use-url-filters'
import { toastError } from '@/lib/use-write'
import { ROUNDS, useCancelSlot, useInvitations, useInvite, usePreviewSlots, usePublishSlots, useSlots, type Invitation, type SlotPreview } from './api'
import { InterviewTabs } from './interview-tabs'

const minutes = (values: number[]) => values.map((value) => ({ value: String(value), label: value === 0 ? 'Không' : `${value} phút` }))
const LENGTHS = minutes([30, 45, 60, 90])
const BREAKS = minutes([0, 10, 15, 30])
const ROUND_OPTIONS = Object.entries(ROUNDS).map(([value, label]) => ({ value, label }))

/** SCR-SLOT-001 */
export function SlotsPage() {
  const { values, set } = useUrlFilters('jobId', 'round')
  const jobs = useJobOptions('PUBLISHED')
  const jobId = values.jobId || String(jobs.data?.[0]?.id ?? '')
  const round: Round = values.round === 'HIRING_MANAGER' ? 'HIRING_MANAGER' : 'TECHNICAL'
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Khung giờ đặt lịch" description="Đăng các giờ người phỏng vấn rảnh, rồi mời ứng viên tự chọn giờ." />
      <InterviewTabs />
      <FilterBar>
        <JobFilter value={jobId} onChange={(value) => set('jobId', value)} />
        <Field label="Vòng">{(control) => <Select {...control} value={round} onValueChange={(value) => set('round', value)} options={ROUND_OPTIONS} />}</Field>
      </FilterBar>
      {jobId ? (
        <div key={`${jobId}-${round}`} className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <Generator jobId={Number(jobId)} round={round} />
          <div className="grid grid-cols-1 gap-6">
            <InviteCandidates jobId={jobId} round={round} />
            <PublishedSlots jobId={jobId} round={round} />
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{jobs.data ? 'Hãy chọn một tin tuyển dụng để đăng khung giờ.' : 'Đang tải tin tuyển dụng...'}</p>
      )}
    </div>
  )
}

function Generator({ jobId, round }: { jobId: number; round: Round }) {
  const technical = round === 'TECHNICAL'
  const [form, setForm] = useState({
    name: '',
    email: '',
    from: businessToday(),
    to: businessToday(),
    dailyStart: '09:00',
    dailyEnd: '17:00',
    length: '60',
    pause: '15',
    location: '',
  })
  const { data: job } = useJob(jobId)
  const { data: manager } = useUser(technical ? null : (job?.hiringManagerId ?? null))
  const [chosen, setChosen] = useState<string[]>([])
  const preview = usePreviewSlots()
  const publish = usePublishSlots()
  const change = (field: keyof typeof form) => (value: string) => {
    setForm((current) => ({ ...current, [field]: value }))
    // The times on screen would no longer be the ones asked for.
    if (field !== 'name' && field !== 'location') preview.reset()
  }

  const showPreview = async () => {
    try {
      const slots = await preview.mutateAsync({
        jobId,
        round,
        interviewerEmail: technical ? form.email.trim() : undefined,
        from: form.from,
        to: form.to,
        dailyStart: form.dailyStart,
        dailyEnd: form.dailyEnd,
        slotMinutes: Number(form.length),
        breakMinutes: Number(form.pause),
      })
      setChosen(slots.filter((slot) => slot.selected && slot.available).map((slot) => slot.startsAt))
    } catch {
      // Shown under the form.
    }
  }
  const publishChosen = () =>
    publish.mutate(
      {
        jobId,
        round,
        ...(technical && { interviewerName: form.name.trim(), interviewerEmail: form.email.trim() }),
        location: form.location.trim(),
        slotMinutes: Number(form.length),
        startTimes: chosen,
      },
      {
        onSuccess: (slots) => {
          toast.success(`Đã đăng ${slots.length} khung giờ.`)
          preview.reset()
          setChosen([])
        },
        // One time became busy, so nothing was saved: show the current state.
        onError: () => void showPreview(),
      },
    )

  const text = (field: 'name' | 'email' | 'location', label: string, type = 'text', props = {}) => (
    <Field label={label} required>
      {(control) => <Input {...control} type={type} value={form[field]} onChange={(event) => change(field)(event.target.value)} {...props} />}
    </Field>
  )
  const interviewerReady = technical ? !!form.name.trim() && !!form.email.trim() : true
  const problem = publish.error ?? preview.error

  return (
    <Panel title="1. Đăng khung giờ">
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          publish.reset()
          void showPreview()
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {technical ? (
            <>
              {text('name', 'Tên người phỏng vấn', 'text', { maxLength: 255 })}
              {text('email', 'Email người phỏng vấn', 'email', { maxLength: 255 })}
            </>
          ) : (
            <Field label="Người phỏng vấn" className="sm:col-span-2" hint="Trưởng bộ phận của tin tuyển dụng">
              {(control) => <Input {...control} readOnly value={manager ? `${manager.fullName} — ${manager.email}` : ''} />}
            </Field>
          )}
          <Field label="Từ ngày" required>
            {(control) => <DateInput {...control} min={businessToday()} value={form.from} onChange={change('from')} />}
          </Field>
          <Field label="Đến ngày" required>
            {(control) => <DateInput {...control} min={form.from} value={form.to} onChange={change('to')} />}
          </Field>
          <Field label="Mỗi ngày từ" required>
            {(control) => <TimeInput {...control} value={form.dailyStart} onChange={change('dailyStart')} />}
          </Field>
          <Field label="Mỗi ngày đến" required>
            {(control) => <TimeInput {...control} value={form.dailyEnd} onChange={change('dailyEnd')} />}
          </Field>
          <Field label="Độ dài mỗi buổi" required>
            {(control) => <Select {...control} value={form.length} onValueChange={change('length')} options={LENGTHS} />}
          </Field>
          <Field label="Nghỉ giữa các buổi">{(control) => <Select {...control} value={form.pause} onValueChange={change('pause')} options={BREAKS} />}</Field>
        </div>
        {text('location', 'Địa điểm hoặc link họp', 'text', { maxLength: 500 })}
        <Button type="submit" variant="outline-primary" className="justify-self-start" loading={preview.isPending} disabled={!interviewerReady || !form.from || !form.to || !form.dailyStart || !form.dailyEnd}>
          Xem trước khung giờ
        </Button>
      </form>
      {problem && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
          {errorMessage(problem)}
        </p>
      )}
      {preview.data && (
        <div className="grid gap-4 border-t pt-4">
          {preview.data.length === 0 && <p className="text-sm text-muted-foreground">Không có khung giờ nào vừa với thời gian này.</p>}
          <SlotChoice slots={preview.data} chosen={chosen} onChange={setChosen} />
          <Button className="justify-self-start" loading={publish.isPending} disabled={chosen.length === 0 || !form.location.trim()} onClick={publishChosen}>
            Đăng {chosen.length} khung giờ
          </Button>
          {!form.location.trim() && <p className="text-xs text-muted-foreground">Nhập địa điểm hoặc link họp để đăng.</p>}
        </div>
      )}
    </Panel>
  )
}

function SlotChoice({ slots, chosen, onChange }: { slots: SlotPreview[]; chosen: string[]; onChange: (chosen: string[]) => void }) {
  const days = Map.groupBy(slots, (slot) => toBusinessDate(slot.startsAt))
  return [...days].map(([day, items]) => (
    <fieldset key={day} className="grid gap-2">
      <legend className="mb-2 text-sm font-medium">{formatDate(day)}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((slot) => (
          <label key={slot.startsAt} className="flex items-center gap-2 text-sm">
            <Checkbox
              disabled={!slot.available}
              checked={chosen.includes(slot.startsAt)}
              onCheckedChange={(checked) => onChange(checked === true ? [...chosen, slot.startsAt] : chosen.filter((time) => time !== slot.startsAt))}
            />
            <span className={slot.available ? 'tabular-nums' : 'text-muted-foreground tabular-nums'}>
              {formatTime(slot.startsAt)}–{formatTime(slot.endsAt)}
              {slot.note && <span className="text-xs text-muted-foreground"> · {slot.note}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  ))
}

const STATE: Record<Invitation['state'], { label: string; tone: Tone }> = {
  WAITING: { label: 'Đang chờ trả lời', tone: 'info' },
  BOOKED: { label: 'Đã đặt lịch', tone: 'good' },
  EXPIRED: { label: 'Hết hạn', tone: 'neutral' },
  UNSUITABLE: { label: 'Không giờ nào phù hợp', tone: 'warning' },
}

function InviteCandidates({ jobId, round }: { jobId: string; round: Round }) {
  const { data: board } = useBoard(Number(jobId))
  const { data: invitations, error } = useInvitations(jobId, round)
  const [selected, setSelected] = useState<number[]>([])
  const invite = useInvite()
  const stage = round === 'TECHNICAL' ? 'CV_PASSED' : 'TECH_PASSED'
  const candidates = board?.columns.find((column) => column.status === stage)?.cards ?? []
  const latest = (applicationId: number) => invitations?.filter((item) => item.applicationId === applicationId).toSorted((a, b) => b.id - a.id)[0]
  const others = (invitations ?? []).filter((item) => item.state !== 'EXPIRED' && !candidates.some((card) => card.applicationId === item.applicationId))

  return (
    <Panel title="2. Mời ứng viên">
      {error && <p className="text-sm text-destructive">{errorMessage(error)}</p>}
      {!board ? (
        <Skeleton className="h-20" />
      ) : candidates.length === 0 ? (
        <p className="text-sm text-muted-foreground">Không có ứng viên nào đang chờ vòng này. Ứng viên cần ở bước {round === 'TECHNICAL' ? 'Đạt vòng CV' : 'Đạt kỹ thuật'}.</p>
      ) : (
        <>
          <ul className="grid gap-3">
            {candidates.map((card) => {
              const invitation = latest(card.applicationId)
              return (
                <li key={card.applicationId} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <label className="flex items-center gap-2 font-medium">
                    <Checkbox
                      checked={selected.includes(card.applicationId)}
                      onCheckedChange={(checked) => setSelected((ids) => (checked === true ? [...ids, card.applicationId] : ids.filter((id) => id !== card.applicationId)))}
                    />
                    {card.candidateName ?? card.code}
                  </label>
                  {invitation && <InvitationState invitation={invitation} />}
                </li>
              )
            })}
          </ul>
          <Button
            className="justify-self-start"
            loading={invite.isPending}
            disabled={selected.length === 0}
            onClick={() =>
              invite.mutate(
                { jobId: Number(jobId), round, applicationIds: selected },
                {
                  onSuccess: ({ warning }) => {
                    if (warning) toast.warning(`Đã gửi lời mời. ${warning}`)
                    else toast.success('Đã gửi lời mời.')
                    setSelected([])
                  },
                  onError: toastError,
                },
              )
            }
          >
            Gửi lời mời đặt lịch
          </Button>
          <p className="text-xs text-muted-foreground">Lời mời mới thay cho link cũ, link cũ sẽ ngừng hoạt động.</p>
        </>
      )}
      {others.length > 0 && (
        <ul className="grid gap-2 border-t pt-4 text-sm">
          {others.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-3">
              {item.candidateName ?? 'Ứng viên chưa có tên'} <InvitationState invitation={item} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function InvitationState({ invitation }: { invitation: Invitation }) {
  const { label, tone } = STATE[invitation.state]
  return (
    <>
      <Badge tone={tone}>{label}</Badge>
      {invitation.state === 'WAITING' && <span className="text-xs text-muted-foreground">đến {formatDateTime(invitation.expiresAt)}</span>}
      {invitation.state === 'WAITING' && import.meta.env.VITE_LOCAL_LOGIN && (
        <Button size="sm" variant="ghost" onClick={() => void openLocalEmailLink('booking', invitation.id)}>
          <ExternalLink /> Mở trang đặt lịch (chạy thử trên máy)
        </Button>
      )}
    </>
  )
}

const isAhead = (instant: string) => Date.parse(instant) > Date.now()

function PublishedSlots({ jobId, round }: { jobId: string; round: Round }) {
  const { data: slots, error } = useSlots(jobId, round)
  const cancel = useCancelSlot()
  const upcoming = slots?.filter((slot) => slot.status !== 'CANCELLED' && isAhead(slot.endsAt))
  return (
    <Panel title="Khung giờ đã đăng">
      {error ? (
        <p className="text-sm text-destructive">{errorMessage(error)}</p>
      ) : !upcoming ? (
        <Skeleton className="h-20" />
      ) : upcoming.length === 0 ? (
        <p className="text-sm text-muted-foreground">Chưa có khung giờ sắp tới.</p>
      ) : (
        <ul className="grid gap-2 text-sm">
          {upcoming.map((slot) => (
            <li key={slot.id} className="flex flex-wrap items-center gap-3">
              <span className="tabular-nums">
                {formatDateTime(slot.startsAt)}–{formatTime(slot.endsAt)}
              </span>
              <span className="text-muted-foreground">{slot.interviewerName}</span>
              <Badge tone={slot.status === 'OPEN' ? 'info' : slot.status === 'BOOKED' ? 'good' : 'neutral'}>{humanize(slot.status)}</Badge>
              {slot.status === 'OPEN' && (
                <Button size="sm" variant="ghost" className="ml-auto text-destructive" disabled={cancel.isPending} onClick={() => cancel.mutate(slot.id, { onSuccess: () => toast.success('Đã đóng khung giờ.'), onError: toastError })}>
                  Đóng
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
