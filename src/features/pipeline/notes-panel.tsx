import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { Panel } from '@/components/ui/panel'
import { Select } from '@/components/ui/select'
import { useUser } from '@/features/directory/api'
import { errorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { useAddNote } from './api'
import type { ApplicationDetail, Note, NoteType } from './types'

const TYPES: Record<NoteType, string> = { PRE_SCREEN: 'Sơ tuyển', INTERVIEW: 'Phỏng vấn' }

export function NotesPanel({ application }: { application: ApplicationDetail }) {
  const [type, setType] = useState<NoteType>('PRE_SCREEN')
  const [content, setContent] = useState('')
  const add = useAddNote()

  const submit = () =>
    add.mutate(
      { id: application.id, type, content: content.trim() },
      {
        onSuccess: () => {
          setContent('')
          toast.success('Đã thêm ghi chú.')
        },
        onError: (error) => toast.error(errorMessage(error)),
      },
    )

  return (
    <Panel title={`Ghi chú đánh giá (${application.notes.length})`}>
      {application.notes.length > 0 && (
        <ul className="grid gap-3">
          {application.notes.map((note) => (
            <NoteItem key={note.id} note={note} />
          ))}
        </ul>
      )}
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
      >
        <Field label="Ghi chú mới" hint={`${content.length} / 2.000`}>
          {(control) => <Textarea {...control} maxLength={2000} value={content} onChange={(event) => setContent(event.target.value)} />}
        </Field>
        <div className="flex justify-between gap-3">
          <div className="w-40">
            <Select
              aria-label="Loại ghi chú"
              value={type}
              onValueChange={(value) => setType(value as NoteType)}
              options={Object.entries(TYPES).map(([value, label]) => ({ value, label }))}
            />
          </div>
          <Button type="submit" loading={add.isPending} disabled={!content.trim()}>
            Lưu ghi chú
          </Button>
        </div>
      </form>
    </Panel>
  )
}

function NoteItem({ note }: { note: Note }) {
  const { data: author } = useUser(note.authorId)
  return (
    <li className="grid gap-1 rounded-lg bg-muted/60 p-4 text-sm">
      <p className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{author?.fullName ?? `Người dùng ${note.authorId}`}</span>
        <span className="text-xs text-muted-foreground">
          {TYPES[note.type]} · {formatDateTime(note.createdAt)}
        </span>
      </p>
      <p className="whitespace-pre-line">{note.content}</p>
    </li>
  )
}
