import { Download, FileSpreadsheet, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { FileDrop, FileTypeIcon } from '@/components/file-drop'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Switch } from '@/components/ui/switch'
import { FormDialog } from '@/features/pipeline/form-dialog'
import { formatDate, formatSize } from '@/lib/format'
import { saveFile } from '@/lib/save-file'
import { toastError } from '@/lib/use-write'
import { useTemplateList, useUpdateTemplate, useUploadTemplate } from './api'

/** UC-04.6 */
export function InterviewTemplatesPage() {
  const [uploading, setUploading] = useState(false)
  const update = useUpdateTemplate()
  return (
    <>
      <PageHeader title="Interview Notes" description="The Excel file interviewers fill in. Imported results are checked against it; new interviews use the newest active one.">
        <Button onClick={() => setUploading(true)}>
          <Plus /> Upload template
        </Button>
      </PageHeader>
      <DataTable
        query={useTemplateList()}
        rowKey={(item) => item.id}
        noun="templates"
        empty={{ title: 'No templates yet.', text: 'Technical interviews need one.', icon: FileSpreadsheet }}
        columns={[
          {
            header: 'Name',
            cell: (item) => (
              <>
                <p className="font-medium">{item.name}</p>
                <p className="text-xs text-muted-foreground">
                  {item.fileName} · {formatSize(item.sizeBytes)}
                </p>
              </>
            ),
          },
          { header: 'Added', cell: (item) => formatDate(item.createdAt) },
          {
            header: 'Active',
            cell: (item) => (
              <Switch
                aria-label={`${item.name} is active`}
                checked={item.active}
                disabled={update.isPending}
                onCheckedChange={(active) => update.mutate({ id: item.id, name: item.name, active }, { onError: toastError })}
              />
            ),
          },
          {
            header: 'File',
            right: true,
            cell: (item) => (
              <Button size="icon" variant="ghost" aria-label={`Download ${item.name}`} onClick={() => saveFile(`/interview-templates/${item.id}/file`, item.fileName)}>
                <Download />
              </Button>
            ),
          },
        ]}
      />
      {uploading && <UploadDialog onClose={() => setUploading(false)} />}
    </>
  )
}

function UploadDialog({ onClose }: { onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [name, setName] = useState('')
  const upload = useUploadTemplate()
  return (
    <FormDialog
      title="Upload template"
      description="It needs the labels Interviewer Name, Interview Date, Result, Evaluation Score and Comments."
      submitLabel="Upload"
      disabled={!file}
      pending={upload.isPending}
      error={upload.error}
      onClose={onClose}
      onSubmit={() =>
        upload.mutate(
          { file: file!, name: name.trim() },
          {
            onSuccess: () => {
              toast.success('Template uploaded.')
              onClose()
            },
          },
        )
      }
    >
      <Field label="Name" hint="Leave empty to use the file name">
        {(control) => <Input {...control} maxLength={255} value={name} onChange={(event) => setName(event.target.value)} />}
      </Field>
      <FileDrop title="Drop the template here" hint="Excel (.xlsx), up to 5 MB" accept=".xlsx" onFiles={([picked]) => setFile(picked)} />
      {file && (
        <p className="flex items-center gap-3 text-sm">
          <FileTypeIcon name={file.name} /> <span className="truncate">{file.name}</span>
        </p>
      )}
    </FormDialog>
  )
}
