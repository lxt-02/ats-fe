import { Building2, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { FormDialog } from '@/features/pipeline/form-dialog'
import { useDeleteDepartment, useDepartmentList, useSaveDepartment, type Department } from './api'

const NONE = 'none'

/** UC-04.5 */
export function DepartmentsPage() {
  const departments = useDepartmentList()
  const [editing, setEditing] = useState<Department | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Department | null>(null)
  const remove = useDeleteDepartment()
  const name = (id: number | null) => departments.data?.find((item) => item.id === id)?.name ?? '—'
  return (
    <>
      <PageHeader title="Teams and units" description="Used for jobs, and by hiring managers to assign approved candidates.">
        <Button onClick={() => setEditing('new')}>
          <Plus /> Add team
        </Button>
      </PageHeader>
      <DataTable
        query={departments}
        rowKey={(item) => item.id}
        noun="teams"
        empty={{ title: 'No teams yet.', text: 'Jobs need a team before they can be published.', icon: Building2 }}
        columns={[
          {
            header: 'Name',
            cell: (item) => (
              <>
                <p className="font-medium">{item.name}</p>
                <p className="text-xs text-muted-foreground">{item.description}</p>
              </>
            ),
          },
          { header: 'Part of', cell: (item) => name(item.parentId) },
          {
            header: 'Actions',
            right: true,
            cell: (item) => (
              <>
                <Button size="sm" variant="ghost" aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}>
                  Edit
                </Button>
                <Button size="sm" variant="ghost" className="text-destructive" aria-label={`Delete ${item.name}`} onClick={() => setDeleting(item)}>
                  Delete
                </Button>
              </>
            ),
          },
        ]}
      />
      {editing && <DepartmentDialog department={editing === 'new' ? null : editing} all={departments.data ?? []} onClose={() => setEditing(null)} />}
      {deleting && (
        <FormDialog
          title={`Delete ${deleting.name}?`}
          description="Existing jobs keep their data, but the team can no longer be chosen."
          submitLabel="Delete"
          destructive
          pending={remove.isPending}
          error={remove.error}
          onClose={() => {
            setDeleting(null)
            remove.reset()
          }}
          onSubmit={() =>
            remove.mutate(deleting.id, {
              onSuccess: () => {
                toast.success('Team deleted.')
                setDeleting(null)
              },
            })
          }
        />
      )}
    </>
  )
}

function DepartmentDialog({ department, all, onClose }: { department: Department | null; all: Department[]; onClose: () => void }) {
  const [name, setName] = useState(department?.name ?? '')
  const [description, setDescription] = useState(department?.description ?? '')
  const [parentId, setParentId] = useState(department?.parentId ?? null)
  const save = useSaveDepartment()
  return (
    <FormDialog
      title={department ? `Edit ${department.name}` : 'Add team'}
      submitLabel="Save"
      disabled={!name.trim()}
      pending={save.isPending}
      error={save.error}
      onClose={onClose}
      onSubmit={() =>
        save.mutate(
          { id: department?.id ?? null, name: name.trim(), description: description.trim() || null, parentId },
          {
            onSuccess: () => {
              toast.success('Team saved.')
              onClose()
            },
          },
        )
      }
    >
      <Field label="Name" required>
        {(control) => <Input {...control} maxLength={255} value={name} onChange={(event) => setName(event.target.value)} />}
      </Field>
      <Field label="Part of">
        {(control) => (
          <Select
            {...control}
            value={String(parentId ?? NONE)}
            onValueChange={(value) => setParentId(value === NONE ? null : Number(value))}
            options={[{ value: NONE, label: 'None' }, ...all.filter((item) => item.id !== department?.id).map((item) => ({ value: String(item.id), label: item.name }))]}
          />
        )}
      </Field>
      <Field label="Description">{(control) => <Textarea {...control} value={description} onChange={(event) => setDescription(event.target.value)} />}</Field>
    </FormDialog>
  )
}
