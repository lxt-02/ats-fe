import { DragDropProvider, DragOverlay, useDraggable, useDroppable } from '@dnd-kit/react'
import { Columns3, Ellipsis, MessageSquare, Shuffle } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Avatar } from '@/components/ui/avatar'
import { Combobox } from '@/components/ui/combobox'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/state'
import { Switch } from '@/components/ui/switch'
import { useJobOptions } from '@/features/jobs/api'
import { formatDate } from '@/lib/format'
import { useSessionUser } from '@/lib/session'
import { cn } from '@/lib/utils'
import { useBoard } from './api'
import { planMove, type StageAction } from './moves'
import { StageActionDialog, type Subject } from './stage-action-dialog'
import type { Board, BoardCard, BoardColumn, Stage } from './types'

const OUTCOMES: Stage[] = ['OFFER_DECLINED', 'TRANSFERRED', 'REJECTED']

/** SCR-INTERNAL-005 */
export function PipelinePage() {
  const [params, setParams] = useSearchParams()
  const jobs = useJobOptions()
  const [showOutcomes, setShowOutcomes] = useState(false)
  const jobId = Number(params.get('jobId')) || (jobs.data?.find((job) => job.status === 'PUBLISHED') ?? jobs.data?.[0])?.id || null
  const board = useBoard(jobId)

  const options = (jobs.data ?? []).map((job) => ({ value: String(job.id), label: job.title }))
  if (board.data && !options.some((option) => option.value === String(board.data.jobId))) {
    options.unshift({ value: String(board.data.jobId), label: board.data.jobTitle })
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Quy trình tuyển dụng</h1>
          <p className="text-sm text-muted-foreground">Bấm vào tên để mở đơn. Muốn chuyển bước, kéo thẻ sang cột kế tiếp hoặc bấm nút ba chấm trên thẻ.</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={showOutcomes} onCheckedChange={setShowOutcomes} /> Hiện đơn đã kết thúc
          </label>
          <div className="w-72">
            <Combobox
              aria-label="Tin tuyển dụng"
              value={jobId ? String(jobId) : ''}
              onValueChange={(value) => setParams({ jobId: value })}
              options={options}
              placeholder="Chọn tin tuyển dụng"
              searchPlaceholder="Tìm tin tuyển dụng..."
              emptyText="Không tìm thấy tin tuyển dụng."
            />
          </div>
        </div>
      </header>
      {board.data ? (
        <BoardView key={board.data.jobId} board={board.data} showOutcomes={showOutcomes} />
      ) : board.error ? (
        <ErrorState title="Không tải được quy trình" error={board.error} onRetry={() => board.refetch()} />
      ) : jobs.error ? (
        <ErrorState title="Không tải được tin tuyển dụng" error={jobs.error} onRetry={() => jobs.refetch()} />
      ) : jobs.data && jobId === null ? (
        <EmptyState icon={Columns3} title="Chưa có tin tuyển dụng nào">
          Quy trình của từng tin tuyển dụng sẽ hiện ở đây.
        </EmptyState>
      ) : (
        <Skeleton className="h-120" />
      )}
    </div>
  )
}

interface Dragged {
  card: BoardCard
  from: Stage
}

function BoardView({ board, showOutcomes }: { board: Board; showOutcomes: boolean }) {
  const isHiringManager = useSessionUser()?.role === 'HIRING_MANAGER'
  const [dragged, setDragged] = useState<Dragged | null>(null)
  const [step, setStep] = useState<{ action: StageAction; subject: Subject } | null>(null)

  const drop = ({ card, from }: Dragged, to: Stage) => {
    if (from === to) return
    const plan = planMove(from, to, isHiringManager)
    if ('blocked' in plan) return void toast.error(plan.blocked)
    setStep({
      action: plan.action,
      subject: { applicationId: card.applicationId, jobId: board.jobId, candidateName: card.candidateName ?? card.code },
    })
  }

  /** The stages a card can go to now, for people who do not drag. */
  const movesOf = (from: Stage) => board.columns.filter(({ status }) => status !== from && 'action' in planMove(from, status, isHiringManager))
  const canDrop = (to: Stage) => !!dragged && 'action' in planMove(dragged.from, to, isHiringManager)
  const columns = board.columns.filter((column) => showOutcomes || !OUTCOMES.includes(column.status))

  return (
    <DragDropProvider
      onDragStart={({ operation }) => setDragged(operation.source?.data as Dragged)}
      onDragEnd={({ operation, canceled }) => {
        setDragged(null)
        const target = operation.target?.data.stage as Stage | undefined
        if (!canceled && target) drop(operation.source?.data as Dragged, target)
      }}
    >
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6">
        {columns.map((column) => (
          <Column key={column.status} column={column} allowed={canDrop(column.status)} moves={movesOf(column.status)} onMove={(card, to) => drop({ card, from: column.status }, to)} />
        ))}
      </div>
      {dragged && !showOutcomes && (
        <div className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 gap-3 border-t bg-background/95 p-3">
          <DropZone stage="REJECTED" label="Thả vào đây để loại" tone="border-red-300 bg-red-50 text-red-800" allowed={canDrop('REJECTED')} />
          <DropZone stage="TRANSFERRED" label="Thả vào đây để chuyển sang tin khác" tone="border-violet-300 bg-violet-50 text-violet-800" allowed={canDrop('TRANSFERRED')} />
          <DropZone stage="OFFER_DECLINED" label="Thả vào đây: ứng viên từ chối nhận việc" tone="border-slate-300 bg-slate-100 text-slate-700" allowed={canDrop('OFFER_DECLINED')} />
        </div>
      )}
      <DragOverlay dropAnimation={null}>{dragged && <CardBody card={dragged.card} className="rotate-2 border-primary shadow-lg" />}</DragOverlay>
      {step && <StageActionDialog {...step} onClose={() => setStep(null)} />}
    </DragDropProvider>
  )
}

interface ColumnProps {
  column: BoardColumn
  allowed: boolean
  moves: BoardColumn[]
  onMove: (card: BoardCard, to: Stage) => void
}

function Column({ column, allowed, moves, onMove }: ColumnProps) {
  const { ref, isDropTarget } = useDroppable({ id: `column-${column.status}`, data: { stage: column.status } })
  return (
    <section
      ref={ref}
      aria-label={column.name}
      className={cn(
        'flex w-56 min-w-56 flex-1 flex-col rounded-xl border-2 border-transparent bg-slate-100 transition-colors',
        allowed && 'border-dashed border-emerald-500 bg-emerald-50',
        isDropTarget && allowed && 'bg-emerald-100',
      )}
    >
      <h2 className="flex items-center gap-2 px-3 py-3 text-sm font-semibold">
        <span aria-hidden className="size-2.5 rounded-full bg-slate-500" style={column.color ? { backgroundColor: column.color } : undefined} />
        {column.name}
        <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-xs tabular-nums">{column.count}</span>
      </h2>
      <ul className="flex max-h-[62dvh] min-h-64 flex-col gap-2 overflow-y-auto px-2 pb-2">
        {column.cards.map((card) => (
          <Card key={card.applicationId} card={card} from={column.status} moves={moves} onMove={(to) => onMove(card, to)} />
        ))}
        {column.cards.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">Chưa có ứng viên</li>}
      </ul>
    </section>
  )
}

function DropZone({ stage, label, tone, allowed }: { stage: Stage; label: string; tone: string; allowed: boolean }) {
  const { ref, isDropTarget } = useDroppable({ id: `zone-${stage}`, data: { stage } })
  return (
    <div ref={ref} className={cn('rounded-lg border-2 border-dashed py-5 text-center text-sm font-medium', tone, !allowed && 'opacity-40', isDropTarget && 'ring-4 ring-ring/30')}>
      {label}
    </div>
  )
}

function Card({ card, from, moves, onMove }: { card: BoardCard; from: Stage; moves: BoardColumn[]; onMove: (to: Stage) => void }) {
  const { ref, isDragging } = useDraggable({ id: card.applicationId, data: { card, from } })
  return (
    <li ref={ref} className={cn('relative cursor-grab rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50', isDragging && 'opacity-40')}>
      <CardBody card={card} link />
      {moves.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`Chuyển bước cho ${card.candidateName ?? card.code}`}
            className="absolute top-2 right-2 grid size-7 place-items-center rounded-md bg-card text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Ellipsis className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {moves.map((stage) => (
              <DropdownMenuItem key={stage.status} destructive={stage.status === 'REJECTED'} onSelect={() => onMove(stage.status)}>
                {stage.status === 'REJECTED' ? 'Loại ứng viên' : stage.status === 'TRANSFERRED' ? 'Chuyển sang tin khác' : `Chuyển sang ${stage.name}`}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  )
}

function CardBody({ card, link, className }: { card: BoardCard; link?: boolean; className?: string }) {
  const name = card.candidateName ?? 'Ứng viên chưa có tên'
  return (
    <article className={cn('grid gap-2 rounded-lg border bg-card p-3 text-sm shadow-xs', className)}>
      <div className="flex items-center gap-2.5">
        <Avatar name={card.candidateName} seed={card.candidateId} className="size-8" />
        <div className={cn('min-w-0', link && 'pr-6')}>
          {link ? (
            <Link to={`/applications/${card.applicationId}`} draggable={false} className="block truncate font-medium hover:text-primary hover:underline">
              {name}
            </Link>
          ) : (
            <p className="truncate font-medium">{name}</p>
          )}
          <p className="truncate text-xs text-muted-foreground">{card.candidateEmail ?? card.code}</p>
        </div>
      </div>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span>Nộp ngày {formatDate(card.appliedAt)}</span>
        {card.transferred && <Shuffle className="size-3.5" aria-label="Chuyển từ tin khác sang" />}
        {card.notesCount > 0 && (
          <span className="ml-auto flex items-center gap-1" title="Ghi chú đánh giá">
            <MessageSquare className="size-3.5" /> {card.notesCount}
          </span>
        )}
      </div>
    </article>
  )
}
