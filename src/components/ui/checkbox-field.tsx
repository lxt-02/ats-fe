import { useId, type ReactNode } from 'react'
import { Checkbox } from './checkbox'

interface CheckboxFieldProps {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  required?: boolean
  disabled?: boolean
  error?: string
  /** Shown under the label, outside of it, so it may hold links and buttons. */
  children?: ReactNode
}

export function CheckboxField({ label, checked, onCheckedChange, required, disabled, error, children }: CheckboxFieldProps) {
  const id = useId()
  return (
    <div className="flex gap-3 text-sm">
      <Checkbox
        id={id}
        className="mt-0.5"
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value === true)}
        disabled={disabled}
        aria-required={required}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      <div className="grid justify-items-start gap-1">
        <label htmlFor={id}>
          {label}
          {required && (
            <span className="text-destructive" aria-hidden>
              {' '}
              *
            </span>
          )}
        </label>
        {children}
        {error && (
          <p id={`${id}-error`} className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
