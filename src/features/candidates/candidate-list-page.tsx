import { SearchX, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { SkillChips } from '@/components/skill-chips'
import { Field } from '@/components/ui/field'
import { FilterBar, SelectFilter } from '@/components/ui/filter-bar'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { MultiCombobox } from '@/components/ui/combobox'
import { Input } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/state'
import { useSkills } from '@/features/directory/api'
import { JobFilter } from '@/features/jobs/job-filter'
import { formatDate } from '@/lib/format'
import { sourceLabel } from '@/lib/sources'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { cn } from '@/lib/utils'
import { CANDIDATE_PAGE_SIZE, useCandidates, type CandidateItem } from './api'
import { ParseBadge } from './parse-badge'

const CV_FILTER = [
  { value: 'PARSED', label: 'Đã đọc CV' },
  { value: 'PARTIAL', label: 'Cần kiểm tra' },
  { value: 'FAILED', label: 'Không đọc được CV' },
  { value: 'PENDING', label: 'Đang đọc CV' },
]
const DUPLICATE_FILTER = [
  { value: 'true', label: 'Chỉ hồ sơ trùng' },
  { value: 'false', label: 'Bỏ hồ sơ trùng' },
]
const COLUMNS = ['Ứng viên', 'Kỹ năng', 'Nguồn', 'CV', 'Số đơn', 'Ngày thêm']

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
      if (value) next.set(name, value)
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

  const clear = () => {
    setText('')
    setParams({})
  }

  const skills = useSkills()
  const candidates = useCandidates(search)

  return (
    <div className="grid grid-cols-1 gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Kho ứng viên</h1>
          <p className="text-sm text-muted-foreground">Tìm, lọc và xem hồ sơ mọi ứng viên</p>
        </div>
        <Button asChild>
          <Link to="/candidates/import">
            <Upload /> Nhập CV
          </Link>
        </Button>
      </header>

      <FilterBar onClear={filtered && clear}>
        <Field label="Tìm ứng viên">
          {(control) => <Input {...control} type="search" placeholder="Tên, email, số điện thoại" maxLength={200} value={text} onChange={(event) => setText(event.target.value)} />}
        </Field>
        <Field label="Kỹ năng">
          {(control) => (
            <MultiCombobox
              {...control}
              values={search.skillIds ? search.skillIds.split(',') : []}
              onValuesChange={(values) => set('skills', values.join(','))}
              options={(skills.data ?? []).map((skill) => ({ value: String(skill.id), label: skill.name }))}
              placeholder="Mọi kỹ năng"
              searchPlaceholder="Tìm kỹ năng..."
              emptyText="Không có kỹ năng phù hợp."
            />
          )}
        </Field>
        <JobFilter value={search.jobId} onChange={(value) => set('job', value)} allLabel="Mọi tin tuyển dụng" />
        <SelectFilter label="Trạng thái CV" all="Mọi CV" value={search.parseStatus} onChange={(value) => set('cv', value)} options={CV_FILTER} />
        <SelectFilter label="Hồ sơ trùng" all="Gồm cả hồ sơ trùng" value={search.duplicate} onChange={(value) => set('duplicate', value)} options={DUPLICATE_FILTER} />
      </FilterBar>

      <section className="overflow-hidden rounded-xl border bg-card shadow-xs">
        {candidates.error ? (
          <ErrorState title="Không tải được danh sách ứng viên" error={candidates.error} onRetry={() => candidates.refetch()} />
        ) : candidates.data?.items.length === 0 ? (
          <EmptyState icon={SearchX} title="Không tìm thấy ứng viên.">
            {filtered ? (
              <Button
                variant="outline-primary"
                onClick={clear}
              >
                Bỏ hết bộ lọc
              </Button>
            ) : (
              'Ứng viên hiện ở đây khi họ nộp đơn hoặc khi bạn nhập CV của họ.'
            )}
          </EmptyState>
        ) : (
          <>
            <div className={cn('overflow-x-auto transition-opacity', candidates.isPlaceholderData && 'opacity-60')}>
              <table className="w-full min-w-4xl text-sm">
                <thead className="bg-muted/60 text-left text-xs font-medium text-muted-foreground">
                  <tr>
                    {COLUMNS.map((heading) => (
                      <th key={heading} scope="col" className={cn('px-4 py-3', heading === 'Số đơn' && 'text-right')}>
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
                noun="ứng viên"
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
              {candidate.fullName ?? 'Ứng viên chưa có tên'}
            </Link>
            {candidate.duplicate && <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800">Trùng</span>}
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
