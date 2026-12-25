import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { FileDrop, FileTypeIcon } from '@/components/file-drop'
import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import { Dialog } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useActiveUsers } from '@/features/directory/api'
import { fromLocalInput, toLocalInput } from '@/lib/format'
import { useCancelInterview, useImportResult, useInterviews, useInterviewTemplates, useReschedule, useSchedule } from './api'
import { FormDialog } from './form-dialog'
import type { ActionProps } from './stage-action-dialog'
import type { Interview, Round } from './types'

interface Slot {
  time: string
  minutes: string
  location: string
}

const slotIsValid = ({ time, minutes }: Slot) => !!time && Number.isInteger(Number(minutes)) && Number(minutes) >= 15 && Number(minutes) <= 480

function SlotFields({ slot, onChange }: { slot: Slot; onChange: (slot: Slot) => void }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Time" required hint="Vietnam time (GMT+7)">
          {(control) => (
            <Input {...control} type="datetime-local" min={toLocalInput(new Date().toISOString())} value={slot.time} onChange={(event) => onChange({ ...slot, time: event.target.value })} />
          )}
        </Field>
        <Field label="Duration (minutes)" required hint="15 to 480">
          {(control) => <Input {...control} type="number" min={15} max={480} step={15} value={slot.minutes} onChange={(event) => onChange({ ...slot, minutes: event.target.value })} />}
        </Field>
      </div>
      <Field label="Location or meeting link">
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
          toast.success('Interview scheduled.')
          onClose()
        },
      },
    )

  return (
    <FormDialog
      title={technical ? 'Schedule technical interview' : 'Schedule HM interview'}
      description={`${subject.candidateName} and the interviewer are invited by email.`}
      submitLabel="Schedule"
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
            <Field label="Interviewer name" required>
              {(control) => <Input {...control} maxLength={255} value={name} onChange={(event) => setName(event.target.value)} />}
            </Field>
            <Field label="Interviewer email" required>
              {(control) => <Input {...control} type="email" maxLength={255} value={email} onChange={(event) => setEmail(event.target.value)} />}
            </Field>
          </div>
          <Field label="Interview Notes template">
            {(control) => (
              <Select
                {...control}
                value={template}
                onValueChange={setTemplate}
                placeholder="Default template"
                options={(templates.data ?? []).map((item) => ({ value: String(item.id), label: item.name }))}
              />
            )}
          </Field>
        </>
      ) : (
        <Field label="Hiring manager">
          {(control) => (
            <Combobox
              {...control}
              value={manager}
              onValueChange={setManager}
              options={(managers.data ?? []).map((person) => ({ value: String(person.id), label: `${person.fullName} — ${person.email}` }))}
              placeholder="Hiring manager of the job"
              searchPlaceholder="Search by name or email..."
              emptyText="No active hiring manager found."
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
      title="Reschedule interview"
      submitLabel="Save"
      disabled={!slotIsValid(slot)}
      pending={reschedule.isPending}
      error={reschedule.error}
      onClose={onClose}
      onSubmit={() =>
        reschedule.mutate(
          { id: interview.id, scheduledAt: fromLocalInput(slot.time), durationMinutes: Number(slot.minutes), location: slot.location.trim() || undefined },
          {
            onSuccess: () => {
              toast.success('Interview rescheduled.')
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
      title="Cancel this interview?"
      submitLabel="Cancel interview"
      destructive
      pending={cancel.isPending}
      error={cancel.error}
      onClose={onClose}
      onSubmit={() =>
        cancel.mutate(
          { id: interview.id, reason: reason.trim() || undefined },
          {
            onSuccess: () => {
              toast.success('Interview cancelled.')
              onClose()
            },
          },
        )
      }
    >
      <Field label="Reason">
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
        title="No scheduled technical interview"
        description={`Schedule a technical interview for ${subject.candidateName} before importing its result.`}
        footer={
          <Button asChild>
            <Link to={`/applications/${subject.applicationId}`} onClick={onClose}>
              Open application
            </Link>
          </Button>
        }
      />
    )
  }
  return (
    <FormDialog
      title="Import technical interview result"
      description={`Upload the completed Interview Notes of ${subject.candidateName}. Pass moves the candidate on, Fail rejects the candidate.`}
      submitLabel="Import"
      disabled={!file || !interview}
      pending={importResult.isPending}
      error={importResult.error ?? interviews.error}
      onClose={onClose}
      onSubmit={() =>
        importResult.mutate(
          { id: interview!.id, file: file! },
          {
            onSuccess: ({ notes }) => {
              toast.success(`Result imported: ${notes?.result === 'PASS' ? 'Pass' : 'Fail'}.`)
              onClose()
            },
          },
        )
      }
    >
      {interviews.isPending ? (
        <Skeleton className="h-36" />
      ) : (
        <FileDrop title="Drop the Interview Notes here" hint="Excel (.xlsx)" accept=".xlsx" onFiles={([picked]) => setFile(picked)} />
      )}
      {file && (
        <p className="flex items-center gap-3 text-sm">
          <FileTypeIcon name={file.name} /> <span className="truncate">{file.name}</span>
        </p>
      )}
    </FormDialog>
  )
}
