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
      <PageHeader title="Phiếu phỏng vấn" description="File Excel người phỏng vấn điền. Kết quả nhập vào được đối chiếu với mẫu này; phỏng vấn mới dùng mẫu đang bật mới nhất.">
        <Button onClick={() => setUploading(true)}>
          <Plus /> Tải mẫu lên
        </Button>
      </PageHeader>
      <DataTable
        query={useTemplateList()}
        rowKey={(item) => item.id}
        noun="mẫu"
        empty={{ title: 'Chưa có mẫu nào.', text: 'Phỏng vấn kỹ thuật cần có một mẫu.', icon: FileSpreadsheet }}
        columns={[
          {
            header: 'Tên',
            cell: (item) => (
              <>
                <p className="font-medium">{item.name}</p>
                <p className="text-xs text-muted-foreground">
                  {item.fileName} · {formatSize(item.sizeBytes)}
                </p>
              </>
            ),
          },
          { header: 'Ngày thêm', cell: (item) => formatDate(item.createdAt) },
          {
            header: 'Đang dùng',
            cell: (item) => (
              <Switch
                aria-label={`${item.name} đang dùng`}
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
              <Button size="icon" variant="ghost" aria-label={`Tải ${item.name}`} onClick={() => saveFile(`/interview-templates/${item.id}/file`, item.fileName)}>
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
      title="Tải mẫu lên"
      description="File cần có các nhãn Interviewer Name, Interview Date, Result, Evaluation Score và Comments."
      submitLabel="Tải lên"
      disabled={!file}
      pending={upload.isPending}
      error={upload.error}
      onClose={onClose}
      onSubmit={() =>
        upload.mutate(
          { file: file!, name: name.trim() },
          {
            onSuccess: () => {
              toast.success('Đã tải mẫu lên.')
              onClose()
            },
          },
        )
      }
    >
      <Field label="Tên" hint="Để trống để lấy theo tên file">
        {(control) => <Input {...control} maxLength={255} value={name} onChange={(event) => setName(event.target.value)} />}
      </Field>
      <FileDrop title="Kéo thả mẫu vào đây" hint="Excel (.xlsx), tối đa 5 MB" accept=".xlsx" onFiles={([picked]) => setFile(picked)} />
      {file && (
        <p className="flex items-center gap-3 text-sm">
          <FileTypeIcon name={file.name} /> <span className="truncate">{file.name}</span>
        </p>
      )}
    </FormDialog>
  )
}
