import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Bold, Heading1, Heading2, Italic, Link, List, ListOrdered, Underline, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'
import { Dialog } from './ui/dialog'
import { Field, type FieldControlProps } from './ui/field'
import { fieldClasses, Input } from './ui/input'

// Same formatting as the backend's HtmlSanitizer allows.
const extensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3, 4] },
    link: { openOnClick: false, protocols: ['mailto'], defaultProtocol: 'https' },
  }),
]

/** Shows stored HTML through the editor's schema, so unknown tags and attributes are never rendered. */
export function RichTextView({ html }: { html: string }) {
  const editor = useEditor({ extensions, content: html, editable: false, editorProps: { attributes: { class: 'rich-text' } } }, [html])
  return <EditorContent editor={editor} />
}

interface RichTextEditorProps extends Partial<FieldControlProps> {
  value: string
  onChange: (html: string) => void
  onBlur?: () => void
}

export function RichTextEditor({ value, onChange, onBlur, ...control }: RichTextEditorProps) {
  const editor = useEditor({
    extensions,
    content: value,
    onUpdate: ({ editor: current }) => onChange(current.isEmpty ? '' : current.getHTML()),
    onBlur: () => onBlur?.(),
  })

  const invalid = control['aria-invalid']
  const describedBy = control['aria-describedby']
  const labelledBy = control['aria-labelledby']
  useEffect(() => {
    editor?.setOptions({
      editorProps: {
        attributes: {
          class: 'rich-text min-h-48 px-3 py-3 outline-none',
          role: 'textbox',
          'aria-multiline': 'true',
          ...(labelledBy && { 'aria-labelledby': labelledBy }),
          ...(describedBy && { 'aria-describedby': describedBy }),
          'aria-invalid': String(!!invalid),
        },
      },
    })
  }, [editor, invalid, describedBy, labelledBy])

  return (
    <div
      aria-invalid={invalid}
      className={cn(fieldClasses, 'overflow-hidden focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30')}
    >
      {editor && <Toolbar editor={editor} />}
      <EditorContent editor={editor} />
    </div>
  )
}

function Toolbar({ editor }: { editor: Editor }) {
  const [linkOpen, setLinkOpen] = useState(false)
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive('bold'),
      italic: current.isActive('italic'),
      underline: current.isActive('underline'),
      h1: current.isActive('heading', { level: 1 }),
      h2: current.isActive('heading', { level: 2 }),
      bullets: current.isActive('bulletList'),
      numbers: current.isActive('orderedList'),
      link: current.isActive('link'),
    }),
  })
  const run = () => editor.chain().focus()
  const tools: [string, LucideIcon, boolean, () => void][] = [
    ['In đậm', Bold, active.bold, () => run().toggleBold().run()],
    ['In nghiêng', Italic, active.italic, () => run().toggleItalic().run()],
    ['Gạch chân', Underline, active.underline, () => run().toggleUnderline().run()],
    ['Tiêu đề lớn', Heading1, active.h1, () => run().toggleHeading({ level: 1 }).run()],
    ['Tiêu đề nhỏ', Heading2, active.h2, () => run().toggleHeading({ level: 2 }).run()],
    ['Danh sách chấm', List, active.bullets, () => run().toggleBulletList().run()],
    ['Danh sách số', ListOrdered, active.numbers, () => run().toggleOrderedList().run()],
    ['Liên kết', Link, active.link, () => setLinkOpen(true)],
  ]
  return (
    <div role="toolbar" aria-label="Định dạng chữ" className="flex flex-wrap gap-0.5 border-b bg-muted/60 p-1">
      {tools.map(([label, Icon, pressed, action]) => (
        <button
          key={label}
          type="button"
          title={label}
          aria-label={label}
          aria-pressed={pressed}
          onClick={action}
          className="rounded-sm p-2 outline-none hover:bg-slate-200 focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-secondary aria-pressed:text-primary"
        >
          <Icon className="size-4" />
        </button>
      ))}
      {linkOpen && <LinkDialog editor={editor} onClose={() => setLinkOpen(false)} />}
    </div>
  )
}

function LinkDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [url, setUrl] = useState<string>(() => editor.getAttributes('link').href ?? '')
  const [error, setError] = useState<string>()

  const apply = () => {
    const typed = url.trim()
    const chain = editor.chain().focus().extendMarkRange('link')
    if (!typed) {
      chain.unsetLink().run()
      return onClose()
    }
    // The backend keeps http, https and mailto links only.
    const href = /^(https?:\/\/|mailto:)/i.test(typed) ? typed : `https://${typed}`
    if (/\s/.test(href) || !URL.canParse(href)) return setError('Nhập một địa chỉ web hoặc link mailto: hợp lệ.')
    if (editor.state.selection.empty && !editor.isActive('link')) {
      editor.chain().focus().insertContent({ type: 'text', text: typed, marks: [{ type: 'link', attrs: { href } }] }).run()
    } else {
      chain.setLink({ href }).run()
    }
    onClose()
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Liên kết"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button onClick={apply}>Áp dụng</Button>
        </>
      }
    >
      <Field label="Địa chỉ" hint="Để trống để bỏ liên kết." error={error}>
        {(control) => (
          <Input
            {...control}
            value={url}
            placeholder="https://"
            onChange={(event) => setUrl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              apply()
            }}
          />
        )}
      </Field>
    </Dialog>
  )
}
