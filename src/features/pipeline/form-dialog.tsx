import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { ApiError, errorMessage } from '@/lib/api'

interface FormDialogProps {
  title: string
  description?: string
  submitLabel: string
  destructive?: boolean
  disabled?: boolean
  pending: boolean
  error: unknown
  onSubmit: () => void
  onClose: () => void
  children?: ReactNode
}

/** Dialog with one form; a refused request is explained in place, so nothing typed is lost. */
export function FormDialog({ title, description, submitLabel, destructive, disabled, pending, error, onSubmit, onClose, children }: FormDialogProps) {
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={destructive ? 'destructive' : 'default'} loading={pending} disabled={disabled} onClick={onSubmit}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4">
        {children}
        {!!error && <Problem error={error} />}
      </div>
    </Dialog>
  )
}

function Problem({ error }: { error: unknown }) {
  // INTERVIEW_R5 lists what is wrong in the spreadsheet.
  const problems = error instanceof ApiError ? error.fieldErrors : []
  return (
    <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
      <p>{errorMessage(error)}</p>
      {problems.length > 0 && (
        <ul className="mt-2 list-disc pl-5">
          {problems.map((problem) => (
            <li key={problem.field}>
              {problem.field}: {problem.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function NoteField({ label, required, value, onChange }: { label: string; required?: boolean; value: string; onChange: (value: string) => void }) {
  return (
    <Field label={label} required={required}>
      {(control) => <Textarea {...control} maxLength={2000} value={value} onChange={(event) => onChange(event.target.value)} />}
    </Field>
  )
}
