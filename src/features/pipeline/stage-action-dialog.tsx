import { useState } from 'react'
import { toast } from 'sonner'
import { Combobox } from '@/components/ui/combobox'
import { Field } from '@/components/ui/field'
import { Select } from '@/components/ui/select'
import { useDepartments } from '@/features/directory/api'
import { useJobOptions } from '@/features/jobs/api'
import { useHmDecision, useMove, useReopen, useTransfer } from './api'
import { FormDialog, NoteField } from './form-dialog'
import { ImportResultDialog, ScheduleDialog } from './interview-dialogs'
import type { StageAction } from './moves'
import { STAGES, type Stage } from './types'

export interface Subject {
  applicationId: number
  jobId: number
  candidateName: string
}

export interface ActionProps {
  subject: Subject
  onClose: () => void
}

/** The form behind each step of the pipeline, shared by the board and the application page. */
export function StageActionDialog({ action, ...props }: ActionProps & { action: StageAction }) {
  switch (action.type) {
    case 'move':
      return <MoveDialog {...props} to={action.to} />
    case 'schedule':
      return <ScheduleDialog {...props} round={action.round} />
    case 'import-result':
      return <ImportResultDialog {...props} />
    case 'transfer':
      return <TransferDialog {...props} />
    case 'approve':
      return <ApproveDialog {...props} />
    case 'decline':
      return <DeclineDialog {...props} />
    case 'reopen':
      return <ReopenDialog {...props} />
  }
}

const finish = (message: string, onClose: () => void) => ({
  onSuccess: () => {
    toast.success(message)
    onClose()
  },
})

const MOVE_HINT: Partial<Record<Stage, string>> = {
  REJECTED: 'Ứng viên có thể nhận email báo không đạt.',
  HIRED: 'Việc này dùng một chỗ tuyển của tin. Ứng viên đã tuyển không chuyển bước lại được.',
}

function MoveDialog({ subject, onClose, to }: ActionProps & { to: Stage }) {
  const [note, setNote] = useState('')
  const move = useMove()
  const rejecting = to === 'REJECTED'
  return (
    <FormDialog
      title={rejecting ? `Loại ${subject.candidateName}?` : `Chuyển ${subject.candidateName} sang ${STAGES[to]}?`}
      description={MOVE_HINT[to]}
      submitLabel={rejecting ? 'Loại' : 'Chuyển'}
      destructive={rejecting}
      disabled={rejecting && !note.trim()}
      pending={move.isPending}
      error={move.error}
      onClose={onClose}
      onSubmit={() => move.mutate({ id: subject.applicationId, to, note: note.trim() || undefined }, finish(`${subject.candidateName}: ${STAGES[to]}.`, onClose))}
    >
      <NoteField label={rejecting ? 'Lý do' : 'Ghi chú'} required={rejecting} value={note} onChange={setNote} />
    </FormDialog>
  )
}

function ReopenDialog({ subject, onClose }: ActionProps) {
  const [note, setNote] = useState('')
  const reopen = useReopen()
  return (
    <FormDialog
      title={`Mở lại đơn của ${subject.candidateName}?`}
      submitLabel="Mở lại đơn"
      pending={reopen.isPending}
      error={reopen.error}
      onClose={onClose}
      onSubmit={() => reopen.mutate({ id: subject.applicationId, note: note.trim() || undefined }, finish('Đã mở lại đơn.', onClose))}
    >
      <NoteField label="Ghi chú" value={note} onChange={setNote} />
    </FormDialog>
  )
}

function TransferDialog({ subject, onClose }: ActionProps) {
  const [target, setTarget] = useState('')
  const [note, setNote] = useState('')
  const jobs = useJobOptions('PUBLISHED')
  const transfer = useTransfer()
  return (
    <FormDialog
      title={`Chuyển ${subject.candidateName} sang tin khác`}
      description="Ứng viên bắt đầu lại từ bước Mới ở tin kia. Đơn này sẽ đóng với trạng thái đã chuyển."
      submitLabel="Chuyển"
      disabled={!target}
      pending={transfer.isPending}
      error={transfer.error ?? jobs.error}
      onClose={onClose}
      onSubmit={() =>
        transfer.mutate({ id: subject.applicationId, targetJobId: Number(target), note: note.trim() || undefined }, finish('Đã chuyển ứng viên.', onClose))
      }
    >
      <Field label="Tin tuyển dụng nhận" required>
        {(control) => (
          <Combobox
            {...control}
            value={target}
            onValueChange={setTarget}
            options={(jobs.data ?? []).filter((job) => job.id !== subject.jobId).map((job) => ({ value: String(job.id), label: job.title }))}
            placeholder="Chọn một tin đang đăng"
            searchPlaceholder="Tìm tin tuyển dụng..."
            emptyText="Không có tin nào khác đang đăng."
          />
        )}
      </Field>
      <NoteField label="Ghi chú" value={note} onChange={setNote} />
    </FormDialog>
  )
}

function ApproveDialog({ subject, onClose }: ActionProps) {
  const [team, setTeam] = useState('')
  const [comment, setComment] = useState('')
  const departments = useDepartments()
  const decide = useHmDecision()
  return (
    <FormDialog
      title={`Duyệt ${subject.candidateName}`}
      submitLabel="Duyệt và phân phòng ban"
      disabled={!team}
      pending={decide.isPending}
      error={decide.error ?? departments.error}
      onClose={onClose}
      onSubmit={() =>
        decide.mutate(
          { id: subject.applicationId, decision: 'APPROVE', teamId: Number(team), comment: comment.trim() || undefined },
          finish('Đã duyệt ứng viên.', onClose),
        )
      }
    >
      <Field label="Phòng ban" required>
        {(control) => (
          <Select
            {...control}
            value={team}
            onValueChange={setTeam}
            placeholder="Chọn phòng ban nhận ứng viên"
            options={(departments.data ?? []).map((item) => ({ value: String(item.id), label: item.name }))}
          />
        )}
      </Field>
      <NoteField label="Nhận xét" value={comment} onChange={setComment} />
    </FormDialog>
  )
}

function DeclineDialog({ subject, onClose }: ActionProps) {
  const [comment, setComment] = useState('')
  const decide = useHmDecision()
  return (
    <FormDialog
      title={`Loại ${subject.candidateName}?`}
      description={MOVE_HINT.REJECTED}
      submitLabel="Loại"
      destructive
      disabled={!comment.trim()}
      pending={decide.isPending}
      error={decide.error}
      onClose={onClose}
      onSubmit={() => decide.mutate({ id: subject.applicationId, decision: 'REJECT', comment: comment.trim() }, finish('Đã loại ứng viên.', onClose))}
    >
      <NoteField label="Lý do" required value={comment} onChange={setComment} />
    </FormDialog>
  )
}
