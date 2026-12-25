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
    if (next.length > MAX_FILES) toast.error(`At most ${MAX_FILES} files at once. The rest were not added.`)
    setFiles(next.slice(0, MAX_FILES))
  }
  const submit = () =>
    upload.mutate({ files: valid, jobId: jobId === NO_JOB ? null : jobId }, { onError: (error) => toast.error(errorMessage(error)) })

  return (
    <div className="mx-auto grid w-full max-w-4xl grid-cols-1 gap-6">
      <header className="grid gap-2">
        <Link to="/candidates" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Back to candidates
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Import Candidate CV</h1>
        <p className="text-sm text-muted-foreground">Upload single or multiple CV files to the ATS talent pool</p>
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
          <Field label="Add to job" hint="With a job, each CV also becomes a new application in its pipeline." className="sm:max-w-md">
            {(control) => (
              <Combobox
                {...control}
                value={jobId}
                onValueChange={setJobId}
                options={[{ value: NO_JOB, label: 'Talent pool only' }, ...(jobs.data ?? []).map((job) => ({ value: String(job.id), label: job.title }))]}
                placeholder="Choose a job"
                searchPlaceholder="Search jobs..."
                emptyText="No published job found."
              />
            )}
          </Field>
          <FileDrop
            title="Drag & drop your CV files here"
            hint={`Supported formats: PDF, DOCX · Max size: 5MB per file · Maximum ${MAX_FILES} files at once`}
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
                        <p className={cn('text-xs', problem ? 'text-destructive' : 'text-success')}>{problem ?? 'Ready to import'}</p>
                      </div>
                      <span className="text-muted-foreground">{formatSize(file.size)}</span>
                      <Button variant="ghost" size="icon" aria-label={`Remove ${file.name}`} disabled={upload.isPending} onClick={() => setFiles(files.filter((item) => item !== file))}>
                        <X />
                      </Button>
                    </li>
                  )
                })}
              </ul>
              <CheckboxField label="I confirm that these candidates have agreed to the use of their data for recruitment." required checked={agreed} onCheckedChange={setAgreed} />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <p className="mr-auto text-sm">
                  {valid.length} ready · {files.length - valid.length} rejected
                </p>
                <Button variant="outline" disabled={upload.isPending} onClick={() => setFiles([])}>
                  Clear all
                </Button>
                <Button disabled={valid.length === 0 || !agreed} loading={upload.isPending} onClick={submit}>
                  Upload {valid.length} valid {valid.length === 1 ? 'file' : 'files'}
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
          {result.imported} imported{result.failed > 0 && `, ${result.failed} failed`}
        </h2>
        {result.imported > 0 && (
          <p className="text-sm text-muted-foreground">Contact details and skills are being read from the CVs. Open a candidate to check them.</p>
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
                <Link to={`/candidates/${item.candidateId}`}>Review</Link>
              </Button>
            )}
          </li>
        ))}
      </ul>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onAgain}>
          Import more
        </Button>
        <Button asChild>
          <Link to="/candidates">Go to candidates</Link>
        </Button>
      </div>
    </section>
  )
}
