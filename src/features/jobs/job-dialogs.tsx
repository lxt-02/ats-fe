import { Check, Globe, TriangleAlert, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { errorMessage } from '@/lib/api'
import { useDeleteJob, useJob, useJobAction } from './api'

interface DialogProps {
  jobId: number
  onClose: () => void
}

/** SCR-JOB-002 confirmation. The list row has no completeness data, so the job itself is loaded. */
export function PublishDialog({ jobId, onClose }: DialogProps) {
  const { data: job, error } = useJob(jobId)
  const action = useJobAction()
  const awaitingApproval = !!job?.requiresApproval && !job.readyToPublish

  const publish = () =>
    action.mutate(
      { id: jobId, action: 'publish' },
      {
        onSuccess: ({ message }) => {
          toast.success(message ?? 'Đã đăng tin tuyển dụng.')
          onClose()
        },
        onError: (cause) => toast.error(errorMessage(cause)),
      },
    )

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      icon={
        <span className="grid size-12 place-items-center rounded-full bg-emerald-50 text-success">
          <Globe className="size-6" />
        </span>
      }
      title="Đăng lên trang tuyển dụng?"
      description="Ứng viên sẽ thấy vị trí này và nộp đơn được."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button variant="success" loading={action.isPending} disabled={!job?.readyToPublish} onClick={publish}>
            Đăng ngay
          </Button>
        </>
      }
    >
      {error && <p className="text-sm text-destructive">{errorMessage(error)}</p>}
      {!job && !error && <Skeleton className="h-36" />}
      {job && (
        <>
          <ul className="grid gap-3 rounded-lg border bg-muted/50 p-4 text-sm">
            <CheckLine label="Tên công việc" done>
              {job.title}
            </CheckLine>
            <CheckLine label="Phòng ban" done={!!job.department}>
              {job.department?.name ?? 'Còn thiếu'}
            </CheckLine>
            <CheckLine label="Mô tả" done={!!job.description}>
              {job.description ? 'Đã có' : 'Còn thiếu'}
            </CheckLine>
            <CheckLine label="Kỹ năng" done={job.skills.length > 0}>
              {job.skills.map((skill) => skill.name).join(', ') || 'Còn thiếu'}
            </CheckLine>
            <CheckLine label="Trưởng bộ phận" done={job.hiringManagerId !== null}>
              {job.hiringManagerId === null ? 'Còn thiếu' : 'Đã chọn'}
            </CheckLine>
          </ul>
          {!job.readyToPublish && (
            <p className="flex gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
              <TriangleAlert className="size-4 shrink-0 translate-y-0.5" />
              {awaitingApproval
                ? 'Tin này chưa đăng được. Hãy điền các ô còn thiếu và xin trưởng bộ phận duyệt trước.'
                : 'Tin này chưa đăng được. Hãy kiểm tra các ô còn thiếu, hạn nộp đơn và số lượng cần tuyển.'}
            </p>
          )}
        </>
      )}
    </Dialog>
  )
}

function CheckLine({ label, done, children }: { label: string; done: boolean; children: ReactNode }) {
  return (
    <li className="flex gap-2">
      {done ? <Check className="size-4 shrink-0 translate-y-0.5 text-success" /> : <X className="size-4 shrink-0 translate-y-0.5 text-destructive" />}
      <span className="text-muted-foreground">{label}:</span>
      <span className="font-medium">{children}</span>
    </li>
  )
}

export function DeleteJobDialog({ jobId, title, onClose, onDeleted }: DialogProps & { title: string; onDeleted?: () => void }) {
  const remove = useDeleteJob()
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Xóa tin tuyển dụng này?"
      description={`“${title}” sẽ bị xóa vĩnh viễn.`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button
            variant="destructive"
            loading={remove.isPending}
            onClick={() =>
              remove.mutate(jobId, {
                onSuccess: () => {
                  toast.success('Đã xóa tin tuyển dụng.')
                  onClose()
                  onDeleted?.()
                },
                onError: (cause) => toast.error(errorMessage(cause)),
              })
            }
          >
            Xóa
          </Button>
        </>
      }
    />
  )
}

/** BRULE-11: a rejection needs a reason. */
export function RejectJobDialog({ jobId, onClose }: DialogProps) {
  const [reason, setReason] = useState('')
  const action = useJobAction()
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Từ chối tin tuyển dụng này?"
      description="Tin trở lại thành bản nháp của nhân viên tuyển dụng, kèm lý do của bạn."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button
            variant="destructive"
            disabled={!reason.trim()}
            loading={action.isPending}
            onClick={() =>
              action.mutate(
                { id: jobId, action: 'reject', reason: reason.trim() },
                {
                  onSuccess: () => {
                    toast.success('Đã từ chối tin tuyển dụng.')
                    onClose()
                  },
                  onError: (cause) => toast.error(errorMessage(cause)),
                },
              )
            }
          >
            Từ chối
          </Button>
        </>
      }
    >
      <Field label="Lý do" required>
        {(control) => <Textarea {...control} maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} />}
      </Field>
    </Dialog>
  )
}
