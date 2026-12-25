import { CloudUpload } from 'lucide-react'
import { useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'

interface FileDropProps {
  id?: string
  title: string
  hint: string
  accept: string
  multiple?: boolean
  invalid?: boolean
  describedBy?: string
  onFiles: (files: File[]) => void
}

export function FileDrop({ id, title, hint, accept, multiple, invalid, describedBy, onFiles }: FileDropProps) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <div
      onDragOver={(event) => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault()
        setOver(false)
        const files = [...event.dataTransfer.files]
        if (files.length > 0) onFiles(multiple ? files : files.slice(0, 1))
      }}
      className={cn(
        'relative grid justify-items-center gap-2 rounded-lg border-2 border-dashed border-indigo-300 bg-secondary/50 px-4 py-8 text-center transition-colors',
        over && 'border-primary bg-secondary',
        invalid && 'border-destructive bg-red-50',
      )}
    >
      <CloudUpload className="size-8 text-primary" />
      <p className="font-medium">{title}</p>
      <Button variant="outline-primary" size="sm" onClick={() => input.current?.click()}>
        Browse files
      </Button>
      <input
        ref={input}
        id={id}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-label={title}
        accept={accept}
        multiple={multiple}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])]
          event.target.value = ''
          if (files.length > 0) onFiles(files)
        }}
      />
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  )
}

export function FileTypeIcon({ name }: { name: string }) {
  const type = name.split('.').pop()?.slice(0, 4).toUpperCase() ?? '?'
  return (
    <span className={cn('grid h-8 w-10 shrink-0 place-items-center rounded text-[10px] font-bold', type === 'PDF' ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-700')}>
      {type}
    </span>
  )
}
