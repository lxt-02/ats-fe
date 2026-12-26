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
      <PageHeader title="Phòng ban" description="Dùng cho tin tuyển dụng và để trưởng bộ phận phân ứng viên đã duyệt.">
        <Button onClick={() => setEditing('new')}>
          <Plus /> Thêm phòng ban
        </Button>
      </PageHeader>
      <DataTable
        query={departments}
        rowKey={(item) => item.id}
        noun="phòng ban"
        empty={{ title: 'Chưa có phòng ban nào.', text: 'Tin tuyển dụng cần có phòng ban mới đăng được.', icon: Building2 }}
        columns={[
          {
            header: 'Tên',
            cell: (item) => (
              <>
                <p className="font-medium">{item.name}</p>
                <p className="text-xs text-muted-foreground">{item.description}</p>
              </>
            ),
          },
          { header: 'Thuộc', cell: (item) => name(item.parentId) },
          {
            header: 'Thao tác',
            right: true,
            cell: (item) => (
              <>
                <Button size="sm" variant="ghost" aria-label={`Sửa ${item.name}`} onClick={() => setEditing(item)}>
                  Sửa
                </Button>
                <Button size="sm" variant="ghost" className="text-destructive" aria-label={`Xóa ${item.name}`} onClick={() => setDeleting(item)}>
                  Xóa
                </Button>
              </>
            ),
          },
        ]}
      />
      {editing && <DepartmentDialog department={editing === 'new' ? null : editing} all={departments.data ?? []} onClose={() => setEditing(null)} />}
      {deleting && (
        <FormDialog
          title={`Xóa ${deleting.name}?`}
          description="Các tin tuyển dụng cũ vẫn giữ dữ liệu, nhưng không chọn được phòng ban này nữa."
          submitLabel="Xóa"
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
                toast.success('Đã xóa phòng ban.')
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
      title={department ? `Sửa ${department.name}` : 'Thêm phòng ban'}
      submitLabel="Lưu"
      disabled={!name.trim()}
      pending={save.isPending}
      error={save.error}
      onClose={onClose}
      onSubmit={() =>
        save.mutate(
          { id: department?.id ?? null, name: name.trim(), description: description.trim() || null, parentId },
          {
            onSuccess: () => {
              toast.success('Đã lưu phòng ban.')
              onClose()
            },
          },
        )
      }
    >
      <Field label="Tên" required>
        {(control) => <Input {...control} maxLength={255} value={name} onChange={(event) => setName(event.target.value)} />}
      </Field>
      <Field label="Thuộc">
        {(control) => (
          <Select
            {...control}
            value={String(parentId ?? NONE)}
            onValueChange={(value) => setParentId(value === NONE ? null : Number(value))}
            options={[{ value: NONE, label: 'Không' }, ...all.filter((item) => item.id !== department?.id).map((item) => ({ value: String(item.id), label: item.name }))]}
          />
        )}
      </Field>
      <Field label="Mô tả">{(control) => <Textarea {...control} value={description} onChange={(event) => setDescription(event.target.value)} />}</Field>
    </FormDialog>
  )
}
