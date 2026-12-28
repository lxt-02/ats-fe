import { Plus, Tags } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { FormDialog } from '@/features/pipeline/form-dialog'
import { useSaveSkill, useSkillList, type SkillDetail } from './api'

/** The skill catalogue behind jobs, CV reading and match scores */
export function SkillsPage() {
  const skills = useSkillList()
  const [keyword, setKeyword] = useState('')
  const [editing, setEditing] = useState<SkillDetail | 'new' | null>(null)
  const wanted = keyword.trim().toLowerCase()
  const shown = skills.data?.filter((skill) => [skill.name, skill.category ?? '', ...skill.alternativeNames].some((text) => text.toLowerCase().includes(wanted)))
  return (
    <>
      <PageHeader title="Skills" description="CVs are searched for these names. Add other spellings so that a skill is still found.">
        <div className="w-52">
          <Input aria-label="Search skills" placeholder="Search skills" value={keyword} onChange={(event) => setKeyword(event.target.value)} />
        </div>
        <Button onClick={() => setEditing('new')}>
          <Plus /> Add skill
        </Button>
      </PageHeader>
      <DataTable
        query={{ ...skills, data: shown }}
        rowKey={(skill) => skill.id}
        noun="skills"
        empty={{ title: 'No skills found.', text: 'Add the skills your jobs ask for.', icon: Tags }}
        columns={[
          { header: 'Name', cell: (skill) => <span className="font-medium">{skill.name}</span> },
          { header: 'Category', cell: (skill) => skill.category ?? '—' },
          { header: 'Other names', cell: (skill) => skill.alternativeNames.join(', ') || '—' },
          {
            header: 'Actions',
            right: true,
            cell: (skill) => (
              <Button size="sm" variant="ghost" aria-label={`Other names of ${skill.name}`} onClick={() => setEditing(skill)}>
                Other names
              </Button>
            ),
          },
        ]}
      />
      {editing && <SkillDialog skill={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function SkillDialog({ skill, onClose }: { skill: SkillDetail | null; onClose: () => void }) {
  const [name, setName] = useState(skill?.name ?? '')
  const [category, setCategory] = useState(skill?.category ?? '')
  const [names, setNames] = useState(skill?.alternativeNames.join(', ') ?? '')
  const save = useSaveSkill()
  return (
    <FormDialog
      title={skill ? `Other names of ${skill.name}` : 'Add skill'}
      submitLabel="Save"
      disabled={!name.trim()}
      pending={save.isPending}
      error={save.error}
      onClose={onClose}
      onSubmit={() =>
        save.mutate(
          { skill, name: name.trim(), category: category.trim() || null, names: names.split(',').map((item) => item.trim()).filter(Boolean) },
          {
            onSuccess: () => {
              toast.success('Skill saved.')
              onClose()
            },
          },
        )
      }
    >
      {!skill && (
        <>
          <Field label="Name" required>
            {(control) => <Input {...control} maxLength={150} value={name} onChange={(event) => setName(event.target.value)} />}
          </Field>
          <Field label="Category">{(control) => <Input {...control} maxLength={150} value={category} onChange={(event) => setCategory(event.target.value)} />}</Field>
        </>
      )}
      <Field label="Other names" hint="Separate them with commas, for example: JS, ECMAScript">
        {(control) => <Input {...control} value={names} onChange={(event) => setNames(event.target.value)} />}
      </Field>
    </FormDialog>
  )
}
