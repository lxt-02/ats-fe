import { ArrowRight, BriefcaseBusiness, Clock, MapPin, Search } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { SkillChips } from '@/components/skill-chips'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/state'
import { formatRelative } from '@/lib/format'
import { humanize } from '@/lib/labels'
import { JobAlertForm } from './job-alert-form'
import { useCareerFilters, useCareerJobs, type CareerJobItem } from './api'

const ALL = 'all'
const SORTS = [
  { value: 'MOST_RECENT', label: 'Mới nhất' },
  { value: 'OLDEST', label: 'Cũ nhất' },
  { value: 'TITLE_ASC', label: 'A-Z' },
  { value: 'TITLE_DESC', label: 'Z-A' },
]

/** SCR-CS-001 and SCR-CS-001a */
export function CareerListPage() {
  const [params, setParams] = useSearchParams()
  const get = (name: string) => params.get(name) ?? ''
  const search = {
    keyword: get('q'),
    departmentId: get('department'),
    location: get('location'),
    employmentType: get('type'),
    sort: SORTS.some((sort) => sort.value === get('sort')) ? get('sort') : 'MOST_RECENT',
  }
  const set = (name: string, value: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value && value !== ALL) next.set(name, value)
      else next.delete(name)
      return next
    })

  const [keyword, setKeyword] = useState(search.keyword)
  const filters = useCareerFilters()
  const jobs = useCareerJobs(search)
  const items = jobs.data?.pages.flatMap((page) => page.items) ?? []
  const total = jobs.data?.pages[0].totalElements
  const filtered = !!(search.keyword || search.departmentId || search.location || search.employmentType)

  return (
    <>
      <section className="bg-linear-to-br from-[#4338ca] to-[#6d28d9] px-4 py-14 text-center text-white sm:py-16">
        <h1 className="text-4xl font-bold tracking-tight sm:text-[42px]">Gia nhập cùng chúng tôi</h1>
        <p className="mt-3 text-white/90">Tìm công việc phù hợp và phát triển sự nghiệp cùng chúng tôi</p>
        <form
          role="search"
          className="mx-auto mt-8 flex max-w-2xl items-center gap-2 rounded-full bg-white p-1.5 pl-5 text-foreground shadow-lg focus-within:ring-4 focus-within:ring-white/40"
          onSubmit={(event) => {
            event.preventDefault()
            set('q', keyword.trim())
          }}
        >
          <Search className="size-5 shrink-0 text-muted-foreground" />
          <input
            type="search"
            aria-label="Tìm việc làm"
            maxLength={200}
            placeholder="Tìm theo tên công việc, kỹ năng hoặc từ khóa..."
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <Button type="submit" className="rounded-full px-6">
            Tìm kiếm
          </Button>
        </form>
        <div className="mx-auto mt-4 grid max-w-2xl gap-3 text-left text-foreground sm:grid-cols-3">
          <Select
            aria-label="Phòng ban"
            value={search.departmentId || ALL}
            onValueChange={(value) => set('department', value)}
            options={[{ value: ALL, label: 'Mọi phòng ban' }, ...(filters.data?.departments ?? []).map((item) => ({ value: String(item.id), label: item.name ?? `#${item.id}` }))]}
          />
          <Select
            aria-label="Địa điểm"
            value={search.location || ALL}
            onValueChange={(value) => set('location', value)}
            options={[{ value: ALL, label: 'Mọi địa điểm' }, ...(filters.data?.locations ?? []).map((value) => ({ value, label: value }))]}
          />
          <Select
            aria-label="Hình thức làm việc"
            value={search.employmentType || ALL}
            onValueChange={(value) => set('type', value)}
            options={[{ value: ALL, label: 'Mọi hình thức' }, ...(filters.data?.employmentTypes ?? []).map((value) => ({ value, label: humanize(value) }))]}
          />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h2 className="flex items-center gap-3 text-xl font-semibold">
            Vị trí đang tuyển
            {total !== undefined && (
              <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
                {total} vị trí
              </span>
            )}
          </h2>
          <div className="w-44">
            <Select aria-label="Sắp xếp theo" value={search.sort} onValueChange={(value) => set('sort', value)} options={SORTS} />
          </div>
        </div>

        {jobs.data ? (
          items.length === 0 ? (
            <EmptyState icon={BriefcaseBusiness} title={filtered ? 'Không có vị trí nào phù hợp.' : 'Hiện chưa có vị trí nào đang tuyển.'}>
              {filtered ? (
                <Button
                  variant="outline-primary"
                  onClick={() => {
                    setKeyword('')
                    setParams({})
                  }}
                >
                  Bỏ hết bộ lọc
                </Button>
              ) : (
                "Bạn quay lại sau nhé, chúng tôi thường xuyên tuyển thêm người."
              )}
            </EmptyState>
          ) : (
            <ul className="grid gap-5 md:grid-cols-2">
              {items.map((job, index) => (
                <motion.li key={job.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: (index % 6) * 0.04 }}>
                  <JobCard job={job} />
                </motion.li>
              ))}
            </ul>
          )
        ) : jobs.error ? (
          <ErrorState title="Không tải được danh sách vị trí" error={jobs.error} onRetry={() => jobs.refetch()} />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-56 rounded-xl" />
            ))}
          </div>
        )}
        {jobs.hasNextPage && (
          <Button variant="outline-primary" className="mx-auto mt-8 flex" loading={jobs.isFetchingNextPage} onClick={() => jobs.fetchNextPage()}>
            Xem thêm vị trí
          </Button>
        )}
        <JobAlertForm
          keyword={search.keyword}
          departmentId={search.departmentId}
          departmentName={filters.data?.departments.find((item) => String(item.id) === search.departmentId)?.name ?? null}
          location={search.location}
        />
      </section>
    </>
  )
}

function JobCard({ job }: { job: CareerJobItem }) {
  return (
    <article className="relative flex h-full flex-col gap-3 rounded-xl border bg-card p-6 shadow-xs transition-shadow hover:shadow-md">
      {job.department?.name && <p className="text-xs font-semibold tracking-wide text-primary uppercase">{job.department.name}</p>}
      <h3 className="text-lg font-semibold">
        <Link to={`/careers/${job.id}`} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50">
          {job.title}
        </Link>
      </h3>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-muted-foreground">
        {job.location && (
          <span className="flex items-center gap-1">
            <MapPin className="size-4" /> {job.location}
          </span>
        )}
        <span className="flex items-center gap-1">
          <Clock className="size-4" /> Đăng {formatRelative(job.publishedAt)}
        </span>
        {job.employmentType && <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800 ring-1 ring-teal-200 ring-inset">{humanize(job.employmentType)}</span>}
      </div>
      {job.excerpt && <p className="line-clamp-2 text-sm text-slate-600">{job.excerpt}</p>}
      {job.skills.length > 0 && <SkillChips skills={job.skills} max={3} />}
      <p aria-hidden className="mt-auto flex items-center gap-1 border-t pt-3 text-sm font-medium text-primary">
        Xem chi tiết <ArrowRight className="size-4" />
      </p>
    </article>
  )
}
