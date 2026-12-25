import { Search, SearchX, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { SkillChips } from '@/components/skill-chips'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Combobox, MultiCombobox } from '@/components/ui/combobox'
import { Input } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/state'
import { useSkills } from '@/features/directory/api'
import { useJobOptions } from '@/features/jobs/api'
import { formatDate } from '@/lib/format'
import { sourceLabel } from '@/lib/sources'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { cn } from '@/lib/utils'
import { CANDIDATE_PAGE_SIZE, useCandidates, type CandidateItem } from './api'
import { ParseBadge } from './parse-badge'

const ALL = 'all'
const CV_FILTER = [
  { value: ALL, label: 'All CVs' },
  { value: 'PARSED', label: 'CV read' },
  { value: 'PARTIAL', label: 'Check details' },
  { value: 'FAILED', label: 'Unreadable CV' },
  { value: 'PENDING', label: 'Reading CV' },
]
const DUPLICATE_FILTER = [
  { value: ALL, label: 'With duplicates' },
  { value: 'true', label: 'Only duplicates' },
  { value: 'false', label: 'No duplicates' },
]
const COLUMNS = ['Candidate', 'Skills', 'Source', 'CV', 'Applications', 'Added']

/** SCR-INTERNAL-003 */
export function CandidateListPage() {
  const [params, setParams] = useSearchParams()
  const get = (name: string) => params.get(name) ?? ''
  const search = {
    keyword: get('q'),
    skillIds: get('skills'),
    jobId: get('job'),
    parseStatus: get('cv'),
    duplicate: get('duplicate'),
    page: Math.max(1, Math.trunc(Number(get('page'))) || 1),
  }
  const filtered = !!(search.keyword || search.skillIds || search.jobId || search.parseStatus || search.duplicate)

  /** Every filter change goes back to the first page. */
  const set = (name: string, value: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('page')
      if (value && value !== ALL) next.set(name, value)
      else next.delete(name)
      return next
    })

  const [text, setText] = useState(search.keyword)
  const keyword = useDebouncedValue(text.trim())
  useEffect(() => {
    setParams(
      (current) => {
        if ((current.get('q') ?? '') === keyword) return current
        const next = new URLSearchParams(current)
        next.delete('page')
        if (keyword) next.set('q', keyword)
        else next.delete('q')
        return next
      },
      { replace: true },
    )
    // setParams changes with every navigation; only a new keyword may write the URL.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [keyword])

  const skills = useSkills()
  const jobs = useJobOptions()
  const candidates = useCandidates(search)

  return (
    <div className="grid grid-cols-1 gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Candidate Database</h1>
          <p className="text-sm text-muted-foreground">Search, filter, and manage your talent pool</p>
        </div>
        <Button asChild>
          <Link to="/candidates/import">
            <Upload /> Import CVs
          </Link>
        </Button>
      </header>

      <section aria-label="Filters" className="grid grid-cols-1 items-start gap-3 rounded-xl border bg-card p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
          <Input type="search" aria-label="Search candidates" placeholder="Search candidates..." maxLength={200} className="pl-9" value={text} onChange={(event) => setText(event.target.value)} />
        </div>
        <MultiCombobox
          aria-label="Skills"
          values={search.skillIds ? search.skillIds.split(',') : []}
          onValuesChange={(values) => set('skills', values.join(','))}
          options={(skills.data ?? []).map((skill) => ({ value: String(skill.id), label: skill.name }))}
          placeholder="Skills"
          searchPlaceholder="Search skills..."
          emptyText="No matching skill."
        />
        <Combobox
          aria-label="Job"
          value={search.jobId || ALL}
          onValueChange={(value) => set('job', value)}
          options={[{ value: ALL, label: 'All jobs' }, ...(jobs.data ?? []).map((job) => ({ value: String(job.id), label: job.title }))]}
          placeholder="Job"
          searchPlaceholder="Search jobs..."
          emptyText="No job found."
        />
        <Select aria-label="CV status" value={search.parseStatus || ALL} onValueChange={(value) => set('cv', value)} options={CV_FILTER} />
        <Select aria-label="Duplicates" value={search.duplicate || ALL} onValueChange={(value) => set('duplicate', value)} options={DUPLICATE_FILTER} />
      </section>

      <section className="overflow-hidden rounded-xl border bg-card shadow-xs">
        {candidates.error ? (
          <ErrorState title="Candidates could not be loaded" error={candidates.error} onRetry={() => candidates.refetch()} />
        ) : candidates.data?.items.length === 0 ? (
          <EmptyState icon={SearchX} title="No candidates found.">
            {filtered ? (
              <Button
                variant="outline-primary"
                onClick={() => {
                  setText('')
                  setParams({})
                }}
              >
                Clear all filters
              </Button>
            ) : (
              'Candidates appear here when they apply or when you import their CVs.'
            )}
          </EmptyState>
        ) : (
          <>
            <div className={cn('overflow-x-auto transition-opacity', candidates.isPlaceholderData && 'opacity-60')}>
              <table className="w-full min-w-4xl text-sm">
                <thead className="bg-muted/60 text-left text-xs font-medium text-muted-foreground">
                  <tr>
                    {COLUMNS.map((heading) => (
                      <th key={heading} scope="col" className={cn('px-4 py-3', heading === 'Applications' && 'text-right')}>
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {candidates.data
                    ? candidates.data.items.map((candidate) => <Row key={candidate.id} candidate={candidate} />)
                    : Array.from({ length: 6 }, (_, index) => (
                        <tr key={index}>
                          <td colSpan={COLUMNS.length} className="px-4 py-3">
                            <Skeleton className="h-10" />
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
            {candidates.data && (
              <Pagination
                noun="candidates"
                size={CANDIDATE_PAGE_SIZE}
                page={candidates.data.page}
                totalPages={candidates.data.totalPages}
                total={candidates.data.totalElements}
                onPage={(page) =>
                  setParams((current) => {
                    const next = new URLSearchParams(current)
                    next.set('page', String(page))
                    return next
                  })
                }
              />
            )}
          </>
        )}
      </section>
    </div>
  )
}

function Row({ candidate }: { candidate: CandidateItem }) {
  return (
    <tr className="transition-colors hover:bg-muted/40">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <Avatar name={candidate.fullName} seed={candidate.id} />
          <div>
            <Link to={`/candidates/${candidate.id}`} className="font-medium hover:text-primary hover:underline">
              {candidate.fullName ?? 'Unnamed candidate'}
            </Link>
            {candidate.duplicate && <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800">Duplicate</span>}
            <p className="text-xs text-muted-foreground">{candidate.email ?? candidate.phone ?? '—'}</p>
          </div>
        </div>
      </td>
      <td className="max-w-64 px-4 py-3">
        <SkillChips skills={candidate.skills} max={3} />
      </td>
      <td className="px-4 py-3">{sourceLabel(candidate.source)}</td>
      <td className="px-4 py-3">{candidate.latestCv ? <ParseBadge status={candidate.latestCv.parseStatus} /> : '—'}</td>
      <td className="px-4 py-3 text-right tabular-nums">{candidate.applicationCount}</td>
      <td className="px-4 py-3 tabular-nums">{formatDate(candidate.createdAt)}</td>
    </tr>
  )
}
