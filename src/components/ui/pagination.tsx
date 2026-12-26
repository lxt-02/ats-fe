import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './button'

interface PaginationProps {
  noun: string
  size: number
  page: number
  totalPages: number
  total: number
  onPage: (page: number) => void
}

export function Pagination({ noun, size, page, totalPages, total, onPage }: PaginationProps) {
  const first = (page - 1) * size + 1
  const start = Math.max(1, Math.min(page - 2, totalPages - 4))
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, index) => start + index)
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
      <p className="text-sm text-muted-foreground tabular-nums">
        Hiển thị {first}-{Math.min(page * size, total)} trong {total} {noun}
      </p>
      <nav aria-label="Các trang" className="flex gap-1">
        <Button size="icon" variant="outline" aria-label="Trang trước" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft />
        </Button>
        {pages.map((number) => (
          <Button
            key={number}
            size="icon"
            variant={number === page ? 'default' : 'outline'}
            aria-label={`Trang ${number}`}
            aria-current={number === page ? 'page' : undefined}
            onClick={() => onPage(number)}
          >
            {number}
          </Button>
        ))}
        <Button size="icon" variant="outline" aria-label="Trang sau" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
          <ChevronRight />
        </Button>
      </nav>
    </div>
  )
}
