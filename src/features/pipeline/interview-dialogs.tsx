import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { FileDrop, FileTypeIcon } from '@/components/file-drop'
import { DateInput, TimeInput } from '@/components/ui/date-input'
import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import { Dialog } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useActiveUsers } from '@/features/directory/api'
import { businessToday, fromLocalInput, toLocalInput } from '@/lib/format'
import { useCancelInterview, useImportResult, useInterviews, useInterviewTemplates, useReschedule, useSchedule } from './api'
import { FormDialog } from './form-dialog'
import type { ActionProps } from './stage-action-dialog'
import type { Interview, Round } from './types'

interface Slot {
  /** YYYY-MM-DDTHH:mm in Vietnam; a part that is not filled in is empty. */
  time: string
  minutes: string
  location: string
}

const slotIsValid = ({ time, minutes }: Slot) => /^.{10}T.{5}$/.test(time) && Number.isInteger(Number(minutes)) && Number(minutes) >= 15 && Number(minutes) <= 480

function SlotFields({ slot, onChange }: { slot: Slot; onChange: (slot: Slot) => void }) {
  const [day = '', hour = ''] = slot.time.split('T')
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Ngày" required>
          {(control) => <DateInput {...control} min={businessToday()} value={day} onChange={(value) => onChange({ ...slot, time: `${value}T${hour}` })} />}
        </Field>
        <Field label="Giờ" required hint="Giờ Việt Nam, ví dụ 14:30">
          {(control) => <TimeInput {...control} value={hour} onChange={(value) => onChange({ ...slot, time: `${day}T${value}` })} />}
        </Field>
        <Field label="Thời lượng (phút)" required hint="Từ 15 đến 480">
          {(control) => <Input {...control} type="number" min={15} max={480} step={15} value={slot.minutes} onChange={(event) => onChange({ ...slot, minutes: event.target.value })} />}
        </Field>
      </div>
      <Field label="Địa điểm hoặc link họp">
        {(control) => <Input {...control} maxLength={500} value={slot.location} onChange={(event) => onChange({ ...slot, location: event.target.value })} />}
      </Field>
    </>
  )
}

export function ScheduleDialog({ subject, onClose, round }: ActionProps & { round: Round }) {
  const technical = round === 'TECHNICAL'
  const [slot, setSlot] = useState<Slot>({ time: '', minutes: '60', location: '' })
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [template, setTemplate] = useState('')
  const [manager, setManager] = useState('')
  const templates = useInterviewTemplates(technical)
  const managers = useActiveUsers('HIRING_MANAGER', !technical)
  const schedule = useSchedule()

  const submit = () =>
    schedule.mutate(
      {
        round,
        candidates: [{ applicationId: subject.applicationId, scheduledAt: fromLocalInput(slot.time) }],
        durationMinutes: Number(slot.minutes),
        location: slot.location.trim() || undefined,
        ...(technical
          ? { interviewerName: name.trim(), interviewerEmail: email.trim(), templateId: Number(template) || undefined }
          : { hiringManagerId: Number(manager) || undefined }),
      },
      {
        onSuccess: () => {
          toast.success('Đã đặt lịch phỏng vấn.')
          onClose()
        },
      },
    )

  return (
    <FormDialog
      title={technical ? 'Đặt lịch phỏng vấn kỹ thuật' : 'Đặt lịch phỏng vấn trưởng bộ phận'}
      description={`${subject.candidateName} và người phỏng vấn sẽ nhận email mời.`}
      submitLabel="Đặt lịch"
      disabled={!slotIsValid(slot) || (technical && (!name.trim() || !email.trim()))}
      pending={schedule.isPending}
      error={schedule.error}
      onClose={onClose}
      onSubmit={submit}
    >
      <SlotFields slot={slot} onChange={setSlot} />
      {technical ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tên người phỏng vấn" required>
              {(control) => <Input {...control} maxLength={255} value={name} onChange={(event) => setName(event.target.value)} />}
            </Field>
            <Field label="Email người phỏng vấn" required>
              {(control) => <Input {...control} type="email" maxLength={255} value={email} onChange={(event) => setEmail(event.target.value)} />}
            </Field>
          </div>
          <Field label="Mẫu phiếu phỏng vấn">
            {(control) => (
              <Select
                {...control}
                value={template}
                onValueChange={setTemplate}
                placeholder="Mẫu mặc định"
                options={(templates.data ?? []).map((item) => ({ value: String(item.id), label: item.name }))}
              />
            )}
          </Field>
        </>
      ) : (
        <Field label="Trưởng bộ phận">
          {(control) => (
            <Combobox
              {...control}
              value={manager}
              onValueChange={setManager}
              options={(managers.data ?? []).map((person) => ({ value: String(person.id), label: `${person.fullName} — ${person.email}` }))}
              placeholder="Trưởng bộ phận của tin tuyển dụng"
              searchPlaceholder="Tìm theo tên hoặc email..."
              emptyText="Không có trưởng bộ phận nào đang hoạt động."
            />
          )}
        </Field>
      )}
    </FormDialog>
  )
}

export function RescheduleDialog({ interview, onClose }: { interview: Interview; onClose: () => void }) {
  const [slot, setSlot] = useState<Slot>(() => ({
    time: toLocalInput(interview.scheduledAt),
    minutes: String(interview.durationMinutes),
    location: interview.location ?? '',
  }))
  const reschedule = useReschedule()
  return (
    <FormDialog
      title="Đổi lịch phỏng vấn"
      submitLabel="Lưu"
      disabled={!slotIsValid(slot)}
      pending={reschedule.isPending}
      error={reschedule.error}
      onClose={onClose}
      onSubmit={() =>
        reschedule.mutate(
          { id: interview.id, scheduledAt: fromLocalInput(slot.time), durationMinutes: Number(slot.minutes), location: slot.location.trim() || undefined },
          {
            onSuccess: () => {
              toast.success('Đã đổi lịch phỏng vấn.')
              onClose()
            },
          },
        )
      }
    >
      <SlotFields slot={slot} onChange={setSlot} />
    </FormDialog>
  )
}

export function CancelInterviewDialog({ interview, onClose }: { interview: Interview; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const cancel = useCancelInterview()
  return (
    <FormDialog
      title="Hủy buổi phỏng vấn này?"
      submitLabel="Hủy phỏng vấn"
      destructive
      pending={cancel.isPending}
      error={cancel.error}
      onClose={onClose}
      onSubmit={() =>
        cancel.mutate(
          { id: interview.id, reason: reason.trim() || undefined },
          {
            onSuccess: () => {
              toast.success('Đã hủy buổi phỏng vấn.')
              onClose()
            },
          },
        )
      }
    >
      <Field label="Lý do">
        {(control) => <Input {...control} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />}
      </Field>
    </FormDialog>
  )
}

/** UC-02.12: the imported result decides, Pass to Technical passed and Fail to Rejected. */
export function ImportResultDialog({ subject, onClose }: ActionProps) {
  const interviews = useInterviews(subject.applicationId)
  const [file, setFile] = useState<File | null>(null)
  const importResult = useImportResult()
  const interview = interviews.data?.find((item) => item.round === 'TECHNICAL' && item.status === 'SCHEDULED')

  if (interviews.data && !interview) {
    return (
      <Dialog
        open
        onOpenChange={(open) => !open && onClose()}
        title="Chưa có lịch phỏng vấn kỹ thuật"
        description={`Hãy đặt lịch phỏng vấn kỹ thuật cho ${subject.candidateName} trước khi nhập kết quả.`}
        footer={
          <Button asChild>
            <Link to={`/applications/${subject.applicationId}`} onClick={onClose}>
              Mở đơn ứng tuyển
            </Link>
          </Button>
        }
      />
    )
  }
  return (
    <FormDialog
      title="Nhập kết quả phỏng vấn kỹ thuật"
      description={`Tải lên phiếu phỏng vấn đã điền của ${subject.candidateName}. Kết quả Đạt sẽ chuyển ứng viên đi tiếp, Không đạt sẽ loại ứng viên.`}
      submitLabel="Nhập"
      disabled={!file || !interview}
      pending={importResult.isPending}
      error={importResult.error ?? interviews.error}
      onClose={onClose}
      onSubmit={() =>
        importResult.mutate(
          { id: interview!.id, file: file! },
          {
            onSuccess: ({ notes }) => {
              toast.success(`Đã nhập kết quả: ${notes?.result === 'PASS' ? 'Đạt' : 'Không đạt'}.`)
              onClose()
            },
          },
        )
      }
    >
      {interviews.isPending ? (
        <Skeleton className="h-36" />
      ) : (
        <FileDrop title="Kéo thả phiếu phỏng vấn vào đây" hint="Excel (.xlsx)" accept=".xlsx" onFiles={([picked]) => setFile(picked)} />
      )}
      {file && (
        <p className="flex items-center gap-3 text-sm">
          <FileTypeIcon name={file.name} /> <span className="truncate">{file.name}</span>
        </p>
      )}
    </FormDialog>
  )
}
