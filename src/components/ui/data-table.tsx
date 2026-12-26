import type { LucideIcon } from 'lucide-react'
import { Inbox } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Page } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Checkbox } from './checkbox'
import { Pagination } from './pagination'
import { Skeleton } from './skeleton'
import { EmptyState, ErrorState } from './state'

export interface Column<T> {
  header: string
  cell: (row: T) => ReactNode
  /** Numbers and row actions */
  right?: boolean
}

export interface Selection<T> {
  selected: number[]
  onChange: (selected: number[]) => void
  /** Names the row for screen readers. */
  label: (row: T) => string
  disabled?: (row: T) => boolean
}

interface DataTableProps<T> {
  columns: Column<T>[]
  query: { data: T[] | Page<T> | undefined; error: unknown; refetch: () => unknown; isPlaceholderData?: boolean }
  rowKey: (row: T) => number | string
  /** Plural, for example "interviews" */
  noun: string
  empty: { title: string; text: ReactNode; icon?: LucideIcon }
  onPage?: (page: number) => void
  selection?: Selection<T>
}

/** Card with a table, its loading, empty and error states, and the pages of a paged answer. */
export function DataTable<T>({ columns, query, rowKey, noun, empty, onPage, selection }: DataTableProps<T>) {
  const { data, error } = query
  const rows = Array.isArray(data) ? data : data?.items
  const page = Array.isArray(data) ? undefined : data
  const selectable = selection && rows ? rows.filter((row) => !selection.disabled?.(row)).map((row) => Number(rowKey(row))) : []
  const chosen = selectable.filter((id) => selection?.selected.includes(id))

  if (error && !rows) return <Card><ErrorState title={`The ${noun} could not be loaded`} error={error} onRetry={query.refetch} /></Card>
  if (rows?.length === 0) return <Card><EmptyState icon={empty.icon ?? Inbox} title={empty.title}>{empty.text}</EmptyState></Card>
  return (
    <Card>
      <div className={cn('overflow-x-auto transition-opacity', query.isPlaceholderData && 'opacity-60')}>
        <table className="w-full min-w-3xl text-sm">
          <thead className="bg-muted/60 text-left text-xs font-medium text-muted-foreground">
            <tr>
              {selection && (
                <th scope="col" className="w-10 px-4 py-3">
                  <Checkbox
                    aria-label="Select all"
                    disabled={selectable.length === 0}
                    checked={chosen.length > 0 && (chosen.length === selectable.length || 'indeterminate')}
                    onCheckedChange={(checked) => selection.onChange(checked === true ? selectable : [])}
                  />
                </th>
              )}
              {columns.map((column) => (
                <th key={column.header} scope="col" className={cn('px-4 py-3', column.right && 'text-right')}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows
              ? rows.map((row) => {
                  const id = Number(rowKey(row))
                  return (
                    <tr key={rowKey(row)} className="transition-colors hover:bg-muted/40">
                      {selection && (
                        <td className="px-4 py-3">
                          <Checkbox
                            aria-label={`Select ${selection.label(row)}`}
                            disabled={selection.disabled?.(row)}
                            checked={selection.selected.includes(id)}
                            onCheckedChange={(checked) => selection.onChange(checked === true ? [...selection.selected, id] : selection.selected.filter((item) => item !== id))}
                          />
                        </td>
                      )}
                      {columns.map((column) => (
                        <td key={column.header} className={cn('px-4 py-3', column.right && 'text-right tabular-nums')}>
                          {column.cell(row)}
                        </td>
                      ))}
                    </tr>
                  )
                })
              : Array.from({ length: 5 }, (_, index) => (
                  <tr key={index}>
                    <td colSpan={columns.length + (selection ? 1 : 0)} className="px-4 py-3">
                      <Skeleton className="h-8" />
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {page && onPage && <Pagination noun={noun} size={page.size} page={page.page} totalPages={page.totalPages} total={page.totalElements} onPage={onPage} />}
    </Card>
  )
}

const Card = ({ children }: { children: ReactNode }) => <section className="overflow-hidden rounded-xl border bg-card shadow-xs">{children}</section>
