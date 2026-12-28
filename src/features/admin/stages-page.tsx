import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Loaded } from '@/components/ui/loaded'
import { PageHeader } from '@/components/ui/page-header'
import { STAGES } from '@/features/pipeline/types'
import { toastError } from '@/lib/use-write'
import { useSaveStage, useStageColumns, type StageColumn } from './api'

/** UC-04.3 */
export function StagesPage() {
  return (
    <>
      <PageHeader title="Pipeline stages" description="Choose how the columns of the pipeline are named, ordered and coloured. The stages themselves and the allowed moves are fixed." />
      <Loaded query={useStageColumns()} noun="stages">
        {(stages) => (
          <ul className="divide-y rounded-xl border bg-card shadow-xs">
            {stages
              .toSorted((a, b) => a.order - b.order)
              .map((stage) => (
                <StageRow key={stage.id} stage={stage} />
              ))}
          </ul>
        )}
      </Loaded>
    </>
  )
}

function StageRow({ stage }: { stage: StageColumn }) {
  const [draft, setDraft] = useState(stage)
  const save = useSaveStage()
  const changed = draft.name.trim() !== stage.name || draft.order !== stage.order || draft.color !== stage.color
  const label = STAGES[stage.status]
  return (
    <li>
      <form
        className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate({ ...draft, name: draft.name.trim() }, { onSuccess: () => toast.success(`${label} saved.`), onError: toastError })
        }}
      >
        <span className="w-40 text-muted-foreground">{label}</span>
        <input type="color" aria-label={`Colour of ${label}`} className="size-9 rounded border bg-card p-1" value={draft.color} onChange={(event) => setDraft({ ...draft, color: event.target.value })} />
        <div className="min-w-40 flex-1">
          <Input aria-label={`Name of ${label}`} maxLength={100} required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </div>
        <div className="w-20">
          <Input aria-label={`Position of ${label}`} type="number" min={1} required value={draft.order || ''} onChange={(event) => setDraft({ ...draft, order: event.target.valueAsNumber || 0 })} />
        </div>
        <Button type="submit" size="sm" variant="outline" disabled={!changed || !draft.name.trim()} loading={save.isPending}>
          Save
        </Button>
      </form>
    </li>
  )
}
