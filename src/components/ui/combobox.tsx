import { Command } from 'cmdk'
import { Check, ChevronsUpDown, X } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import type { FieldControlProps } from './field'
import { fieldClasses } from './input'
import type { Option } from './select'

interface BaseProps extends Partial<FieldControlProps> {
  options: Option[]
  placeholder: string
  searchPlaceholder: string
  emptyText: string
  disabled?: boolean
}

interface PickerProps extends BaseProps {
  selected: string[]
  onPick: (value: string) => void
  closeOnPick: boolean
  text: string | null
}

function Picker({
  options,
  selected,
  onPick,
  closeOnPick,
  text,
  placeholder,
  searchPlaceholder,
  emptyText,
  disabled,
  ...control
}: PickerProps) {
  const [open, setOpen] = useState(false)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        type="button"
        role="combobox"
        aria-expanded={open}
        disabled={disabled}
        className={cn(fieldClasses, 'flex h-10 items-center justify-between gap-2 px-3')}
        {...control}
      >
        <span className={cn('truncate', !text && 'text-muted-foreground')}>{text ?? placeholder}</span>
        <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          className="z-50 w-(--radix-popover-trigger-width) min-w-56 rounded-md border bg-popover shadow-md data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <Command>
            <Command.Input
              placeholder={searchPlaceholder}
              className="h-10 w-full border-b bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground"
            />
            <Command.List className="max-h-60 overflow-y-auto p-1">
              <Command.Empty className="py-6 text-center text-sm text-muted-foreground">{emptyText}</Command.Empty>
              {options.map((option) => (
                <Command.Item
                  key={option.value}
                  value={option.value}
                  keywords={[option.label]}
                  onSelect={() => {
                    onPick(option.value)
                    if (closeOnPick) setOpen(false)
                  }}
                  className="flex cursor-default items-center justify-between rounded-sm px-2 py-2 text-sm select-none data-[selected=true]:bg-accent"
                >
                  {option.label}
                  {selected.includes(option.value) && <Check className="size-4 text-primary" />}
                </Command.Item>
              ))}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export function Combobox({ value, onValueChange, ...props }: BaseProps & { value: string; onValueChange: (value: string) => void }) {
  return (
    <Picker
      {...props}
      selected={value ? [value] : []}
      text={props.options.find((option) => option.value === value)?.label ?? null}
      onPick={onValueChange}
      closeOnPick
    />
  )
}

export function MultiCombobox({ values, onValuesChange, ...props }: BaseProps & { values: string[]; onValuesChange: (values: string[]) => void }) {
  const toggle = (value: string) =>
    onValuesChange(values.includes(value) ? values.filter((item) => item !== value) : [...values, value])
  const chosen = values.map((value) => props.options.find((option) => option.value === value) ?? { value, label: value })
  return (
    <div className="grid gap-2">
      <Picker {...props} selected={values} text={null} onPick={toggle} closeOnPick={false} />
      {chosen.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {chosen.map((option) => (
            <li
              key={option.value}
              className="inline-flex items-center gap-1 rounded-full bg-secondary py-1 pr-1 pl-3 text-xs font-medium text-secondary-foreground"
            >
              {option.label}
              <button
                type="button"
                aria-label={`Remove ${option.label}`}
                onClick={() => toggle(option.value)}
                className="rounded-full p-0.5 outline-none hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
