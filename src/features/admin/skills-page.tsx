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
      <PageHeader title="Kỹ năng" description="Hệ thống tìm các tên này trong CV. Hãy thêm các cách viết khác để không bỏ sót.">
        <div className="w-52">
          <Input aria-label="Tìm kỹ năng" placeholder="Tìm kỹ năng" value={keyword} onChange={(event) => setKeyword(event.target.value)} />
        </div>
        <Button onClick={() => setEditing('new')}>
          <Plus /> Thêm kỹ năng
        </Button>
      </PageHeader>
      <DataTable
        query={{ ...skills, data: shown }}
        rowKey={(skill) => skill.id}
        noun="kỹ năng"
        empty={{ title: 'Không tìm thấy kỹ năng.', text: 'Hãy thêm các kỹ năng mà tin tuyển dụng cần.', icon: Tags }}
        columns={[
          { header: 'Tên', cell: (skill) => <span className="font-medium">{skill.name}</span> },
          { header: 'Nhóm', cell: (skill) => skill.category ?? '—' },
          { header: 'Tên khác', cell: (skill) => skill.alternativeNames.join(', ') || '—' },
          {
            header: 'Thao tác',
            right: true,
            cell: (skill) => (
              <Button size="sm" variant="ghost" aria-label={`Tên khác của ${skill.name}`} onClick={() => setEditing(skill)}>
                Tên khác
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
      title={skill ? `Tên khác của ${skill.name}` : 'Thêm kỹ năng'}
      submitLabel="Lưu"
      disabled={!name.trim()}
      pending={save.isPending}
      error={save.error}
      onClose={onClose}
      onSubmit={() =>
        save.mutate(
          { skill, name: name.trim(), category: category.trim() || null, names: names.split(',').map((item) => item.trim()).filter(Boolean) },
          {
            onSuccess: () => {
              toast.success('Đã lưu kỹ năng.')
              onClose()
            },
          },
        )
      }
    >
      {!skill && (
        <>
          <Field label="Tên" required>
            {(control) => <Input {...control} maxLength={150} value={name} onChange={(event) => setName(event.target.value)} />}
          </Field>
          <Field label="Nhóm">{(control) => <Input {...control} maxLength={150} value={category} onChange={(event) => setCategory(event.target.value)} />}</Field>
        </>
      )}
      <Field label="Tên khác" hint="Cách nhau bằng dấu phẩy, ví dụ: JS, ECMAScript">
        {(control) => <Input {...control} value={names} onChange={(event) => setNames(event.target.value)} />}
      </Field>
    </FormDialog>
  )
}
