import { useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CheckboxField } from '@/components/ui/checkbox-field'
import { Dialog } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { Loaded } from '@/components/ui/loaded'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { Select } from '@/components/ui/select'
import { useEmailTemplates, usePreviewEmailTemplate, useSaveEmailTemplate, type EmailTemplate } from '@/features/emails/api'
import { EmailBody } from '@/features/emails/email-body'
import { humanize } from '@/lib/labels'
import { useUrlFilters } from '@/lib/use-url-filters'
import { toastError } from '@/lib/use-write'

/** UC-04.4 */
export function EmailTemplatesPage() {
  const { values, set } = useUrlFilters('type')
  return (
    <>
      <PageHeader title="Mẫu email" description="Nội dung của mọi email tự động. Thay đổi có hiệu lực từ email kế tiếp." />
      <Loaded query={useEmailTemplates()} noun="mẫu email">
        {(templates) => {
          const template = templates.find((item) => item.type === values.type) ?? templates[0]
          return (
            <>
              <div className="max-w-sm">
                <Select
                  aria-label="Mẫu"
                  value={template.type}
                  onValueChange={(value) => set('type', value)}
                  options={templates.map((item) => ({ value: item.type, label: humanize(item.type) }))}
                />
              </div>
              <TemplateForm key={`${template.type}-${template.version}`} template={template} />
            </>
          )
        }}
      </Loaded>
    </>
  )
}

function TemplateForm({ template }: { template: EmailTemplate }) {
  const [name, setName] = useState(template.name)
  const [subject, setSubject] = useState(template.subject)
  const [bodyHtml, setBodyHtml] = useState(template.bodyHtml)
  const [active, setActive] = useState(template.active)
  const save = useSaveEmailTemplate()
  const preview = usePreviewEmailTemplate()
  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate({ type: template.type, name: name.trim(), subject: subject.trim(), bodyHtml, active }, { onSuccess: () => toast.success('Đã lưu mẫu email.'), onError: toastError })
      }}
    >
      <Panel title={`${humanize(template.type)}, phiên bản ${template.version}`}>
        <Field label="Tên" required>
          {(control) => <Input {...control} required maxLength={255} value={name} onChange={(event) => setName(event.target.value)} />}
        </Field>
        <Field label="Tiêu đề" required>
          {(control) => <Input {...control} required maxLength={255} value={subject} onChange={(event) => setSubject(event.target.value)} />}
        </Field>
        {/* The stored HTML has inline styles for mail programs, which a rich text editor would drop. */}
        <Field label="Nội dung (HTML)" required>
          {(control) => <Textarea {...control} required maxLength={50_000} rows={16} className="font-mono text-xs" value={bodyHtml} onChange={(event) => setBodyHtml(event.target.value)} />}
        </Field>
        <div className="grid gap-2 text-sm">
          <h3 className="font-medium">Các giá trị có thể chèn</h3>
          <div className="flex flex-wrap gap-2">
            {template.variables.map((variable) => (
              <Badge key={variable}>{`{{${variable}}}`}</Badge>
            ))}
          </div>
        </div>
        <CheckboxField label="Gửi email này" checked={active} onCheckedChange={setActive}>
          <p className="text-xs text-muted-foreground">Khi tắt, hệ thống không gửi và ghi lại là đã bỏ qua.</p>
        </CheckboxField>
        <div className="flex gap-2">
          <Button type="submit" loading={save.isPending}>
            Lưu
          </Button>
          <Button variant="outline" loading={preview.isPending} onClick={() => preview.mutate({ type: template.type, subject, bodyHtml }, { onError: toastError })}>
            Xem trước
          </Button>
        </div>
      </Panel>
      {preview.data && (
        <Dialog
          open
          onOpenChange={(open) => !open && preview.reset()}
          title={preview.data.subject}
          description="Với dữ liệu mẫu"
          footer={
            <Button variant="outline" onClick={() => preview.reset()}>
              Đóng
            </Button>
          }
        >
          <EmailBody html={preview.data.bodyHtml} />
        </Dialog>
      )}
    </form>
  )
}
