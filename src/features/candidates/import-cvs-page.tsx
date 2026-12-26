import { ArrowLeft, CircleCheck, CircleX, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { FileDrop, FileTypeIcon } from '@/components/file-drop'
import { Button } from '@/components/ui/button'
import { CheckboxField } from '@/components/ui/checkbox-field'
import { Combobox } from '@/components/ui/combobox'
import { Field } from '@/components/ui/field'
import { useJobOptions } from '@/features/jobs/api'
import { errorMessage } from '@/lib/api'
import { cvProblem } from '@/lib/cv-file'
import { formatSize } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useImportCvs, type ImportResult } from './api'

const MAX_FILES = 20
const NO_JOB = 'none'
const keyOf = (file: File) => `${file.name}/${file.size}`

/** SCR-INTERNAL-001 */
export function ImportCvsPage() {
  const [files, setFiles] = useState<File[]>([])
  const [jobId, setJobId] = useState(NO_JOB)
  const [agreed, setAgreed] = useState(false)
  const jobs = useJobOptions('PUBLISHED')
  const upload = useImportCvs()
  const valid = files.filter((file) => !cvProblem(file))

  const add = (picked: File[]) => {
    const known = new Set(files.map(keyOf))
    const next = [...files, ...picked.filter((file) => !known.has(keyOf(file)))]
    if (next.length > MAX_FILES) toast.error(`Mỗi lần tối đa ${MAX_FILES} file. Các file còn lại chưa được thêm.`)
    setFiles(next.slice(0, MAX_FILES))
  }
  const submit = () =>
    upload.mutate({ files: valid, jobId: jobId === NO_JOB ? null : jobId }, { onError: (error) => toast.error(errorMessage(error)) })

  return (
    <div className="mx-auto grid w-full max-w-4xl grid-cols-1 gap-6">
      <header className="grid gap-2">
        <Link to="/candidates" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Về danh sách ứng viên
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Nhập CV ứng viên</h1>
        <p className="text-sm text-muted-foreground">Tải lên một hoặc nhiều file CV</p>
      </header>

      {upload.data ? (
        <Results
          result={upload.data}
          onAgain={() => {
            upload.reset()
            setFiles([])
            setAgreed(false)
          }}
        />
      ) : (
        <section className="grid grid-cols-1 gap-5 rounded-xl border bg-card p-6 shadow-xs">
          <Field label="Thêm vào tin tuyển dụng" hint="Nếu chọn một tin, mỗi CV sẽ thành một đơn mới trong quy trình của tin đó." className="sm:max-w-md">
            {(control) => (
              <Combobox
                {...control}
                value={jobId}
                onValueChange={setJobId}
                options={[{ value: NO_JOB, label: 'Chỉ lưu hồ sơ ứng viên' }, ...(jobs.data ?? []).map((job) => ({ value: String(job.id), label: job.title }))]}
                placeholder="Chọn tin tuyển dụng"
                searchPlaceholder="Tìm tin tuyển dụng..."
                emptyText="Không tìm thấy tin đang đăng."
              />
            )}
          </Field>
          <FileDrop
            title="Kéo thả file CV vào đây"
            hint={`Định dạng: PDF, DOCX · Tối đa 5MB mỗi file · Tối đa ${MAX_FILES} file mỗi lần`}
            accept=".pdf,.docx"
            multiple
            onFiles={add}
          />
          {files.length > 0 && (
            <>
              <ul className="divide-y overflow-hidden rounded-lg border text-sm">
                {files.map((file) => {
                  const problem = cvProblem(file)
                  return (
                    <li key={keyOf(file)} className={cn('flex items-center gap-3 p-3', problem && 'bg-red-50')}>
                      <FileTypeIcon name={file.name} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{file.name}</p>
                        <p className={cn('text-xs', problem ? 'text-destructive' : 'text-success')}>{problem ?? 'Sẵn sàng để nhập'}</p>
                      </div>
                      <span className="text-muted-foreground">{formatSize(file.size)}</span>
                      <Button variant="ghost" size="icon" aria-label={`Bỏ ${file.name}`} disabled={upload.isPending} onClick={() => setFiles(files.filter((item) => item !== file))}>
                        <X />
                      </Button>
                    </li>
                  )
                })}
              </ul>
              <CheckboxField label="Tôi xác nhận các ứng viên này đã đồng ý cho dùng dữ liệu của họ để tuyển dụng." required checked={agreed} onCheckedChange={setAgreed} />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <p className="mr-auto text-sm">
                  {valid.length} sẵn sàng · {files.length - valid.length} không hợp lệ
                </p>
                <Button variant="outline" disabled={upload.isPending} onClick={() => setFiles([])}>
                  Bỏ hết
                </Button>
                <Button disabled={valid.length === 0 || !agreed} loading={upload.isPending} onClick={submit}>
                  Tải lên {valid.length} file hợp lệ
                </Button>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  )
}

function Results({ result, onAgain }: { result: ImportResult; onAgain: () => void }) {
  return (
    <section className="grid grid-cols-1 gap-5 rounded-xl border bg-card p-6 shadow-xs">
      <div>
        <h2 className="font-semibold">
          {result.imported} đã nhập{result.failed > 0 && `, ${result.failed} lỗi`}
        </h2>
        {result.imported > 0 && (
          <p className="text-sm text-muted-foreground">Hệ thống đang đọc thông tin liên hệ và kỹ năng từ CV. Hãy mở từng ứng viên để kiểm tra.</p>
        )}
      </div>
      <ul className="divide-y rounded-lg border text-sm">
        {result.results.map((item, index) => (
          <li key={index} className="flex items-center gap-3 p-3">
            {item.success ? <CircleCheck className="size-5 shrink-0 text-success" /> : <CircleX className="size-5 shrink-0 text-destructive" />}
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{item.fileName}</p>
              {item.message && <p className="text-xs text-muted-foreground">{item.message}</p>}
            </div>
            {item.candidateId !== null && (
              <Button asChild size="sm" variant="outline">
                <Link to={`/candidates/${item.candidateId}`}>Kiểm tra</Link>
              </Button>
            )}
          </li>
        ))}
      </ul>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onAgain}>
          Nhập thêm
        </Button>
        <Button asChild>
          <Link to="/candidates">Đến danh sách ứng viên</Link>
        </Button>
      </div>
    </section>
  )
}
