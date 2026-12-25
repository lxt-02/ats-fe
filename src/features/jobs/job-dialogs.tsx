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
          toast.success(message ?? 'Job published.')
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
      title="Publish to Career Site?"
      description="Candidates will be able to see this position and apply."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="success" loading={action.isPending} disabled={!job?.readyToPublish} onClick={publish}>
            Publish now
          </Button>
        </>
      }
    >
      {error && <p className="text-sm text-destructive">{errorMessage(error)}</p>}
      {!job && !error && <Skeleton className="h-36" />}
      {job && (
        <>
          <ul className="grid gap-3 rounded-lg border bg-muted/50 p-4 text-sm">
            <CheckLine label="Job title" done>
              {job.title}
            </CheckLine>
            <CheckLine label="Department" done={!!job.department}>
              {job.department?.name ?? 'Missing'}
            </CheckLine>
            <CheckLine label="Description" done={!!job.description}>
              {job.description ? 'Complete' : 'Missing'}
            </CheckLine>
            <CheckLine label="Skills" done={job.skills.length > 0}>
              {job.skills.map((skill) => skill.name).join(', ') || 'Missing'}
            </CheckLine>
            <CheckLine label="Hiring manager" done={job.hiringManagerId !== null}>
              {job.hiringManagerId === null ? 'Missing' : 'Assigned'}
            </CheckLine>
          </ul>
          {!job.readyToPublish && (
            <p className="flex gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
              <TriangleAlert className="size-4 shrink-0 translate-y-0.5" />
              {awaitingApproval
                ? 'This job is not ready. Complete the missing fields and get the hiring manager’s approval first.'
                : 'This job is not ready. Check the missing fields, the deadline and the number of openings.'}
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
      title="Delete this job?"
      description={`“${title}” will be removed permanently.`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            loading={remove.isPending}
            onClick={() =>
              remove.mutate(jobId, {
                onSuccess: () => {
                  toast.success('Job deleted.')
                  onClose()
                  onDeleted?.()
                },
                onError: (cause) => toast.error(errorMessage(cause)),
              })
            }
          >
            Delete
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
      title="Reject this requisition?"
      description="It goes back to the recruiter as a draft, with your reason."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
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
                    toast.success('Requisition rejected.')
                    onClose()
                  },
                  onError: (cause) => toast.error(errorMessage(cause)),
                },
              )
            }
          >
            Reject
          </Button>
        </>
      }
    >
      <Field label="Reason" required>
        {(control) => <Textarea {...control} maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} />}
      </Field>
    </Dialog>
  )
}
