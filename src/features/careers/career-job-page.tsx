import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { RichTextView } from '@/components/rich-text'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { Skeleton } from '@/components/ui/skeleton'
import { useCareerJob } from './api'
import { JobSummary, JobUnavailable } from './job-summary'

export function CareerJobPage() {
  const { data: job, error } = useCareerJob(Number(useParams().id))
  if (error) return <JobUnavailable error={error} />
  if (!job) return <Skeleton className="mx-auto my-10 h-120 max-w-6xl" />
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link to="/careers" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to jobs
      </Link>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-balance">{job.title}</h1>
      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel title="Job description">{job.description && <RichTextView html={job.description} />}</Panel>
        <JobSummary job={job}>
          {job.acceptingApplications ? (
            <Button asChild className="w-full">
              <Link to={`/careers/${job.id}/apply`}>Apply now</Link>
            </Button>
          ) : (
            <p className="rounded-md bg-muted p-3 text-sm">This position is no longer accepting applications.</p>
          )}
        </JobSummary>
      </div>
    </div>
  )
}
