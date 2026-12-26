import { Plus, Users } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { FilterBar, SelectFilter } from '@/components/ui/filter-bar'
import { Badge, type Tone } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTable, type Column } from '@/components/ui/data-table'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { FormDialog } from '@/features/pipeline/form-dialog'
import { humanize } from '@/lib/labels'
import { useSessionUser, type Role } from '@/lib/session'
import { useUrlFilters } from '@/lib/use-url-filters'
import { useDepartmentList, useSaveUser, useUsers, type PortalUser, type UserStatus, type UserValues } from './api'

const NONE = 'none'
const options = (values: string[]) => values.map((value) => ({ value, label: humanize(value) }))
const ROLES = options(['RECRUITER', 'HIRING_MANAGER', 'ADMIN', 'CANDIDATE'])
const STATUSES = options(['ACTIVE', 'INACTIVE', 'LOCKED'])
const TONE: Record<UserStatus, Tone> = { ACTIVE: 'good', INACTIVE: 'neutral', LOCKED: 'bad' }

/** UC-04.2 */
export function UsersPage() {
  const { values, set, clear, page, setPage } = useUrlFilters('keyword', 'role', 'status')
  const [keyword, setKeyword] = useState(values.keyword)
  const [editing, setEditing] = useState<PortalUser | 'new' | null>(null)
  const columns: Column<PortalUser>[] = [
    {
      header: 'Tên',
      cell: (user) => (
        <>
          <p className="font-medium">{user.fullName}</p>
          <p className="text-xs text-muted-foreground">{user.email}</p>
        </>
      ),
    },
    { header: 'Vai trò', cell: (user) => humanize(user.role) },
    { header: 'Đăng nhập bằng', cell: (user) => humanize(user.authProvider) },
    { header: 'Trạng thái', cell: (user) => <Badge tone={TONE[user.status]}>{humanize(user.status)}</Badge> },
    {
      header: 'Thao tác',
      right: true,
      cell: (user) => (
        <Button size="sm" variant="ghost" aria-label={`Sửa ${user.fullName}`} onClick={() => setEditing(user)}>
          Sửa
        </Button>
      ),
    },
  ]
  return (
    <>
      <PageHeader title="Người dùng và vai trò" description="Nhân viên đăng nhập bằng tài khoản công ty. Hãy thêm địa chỉ email của họ ở đây trước để cấp vai trò.">
        <Button onClick={() => setEditing('new')}>
          <Plus /> Thêm người dùng
        </Button>
      </PageHeader>
      <FilterBar onClear={clear && (() => { setKeyword(''); clear() })}>
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault()
            set('keyword', keyword.trim())
          }}
        >
          <Field label="Tìm người dùng">
            {(control) => <Input {...control} placeholder="Tên hoặc email" value={keyword} onChange={(event) => setKeyword(event.target.value)} onBlur={() => set('keyword', keyword.trim())} />}
          </Field>
        </form>
        <SelectFilter label="Vai trò" all="Mọi vai trò" value={values.role} onChange={(value) => set('role', value)} options={ROLES} />
        <SelectFilter label="Trạng thái" all="Mọi trạng thái" value={values.status} onChange={(value) => set('status', value)} options={STATUSES} />
      </FilterBar>
      <DataTable
        columns={columns}
        query={useUsers({ ...values, page })}
        rowKey={(user) => user.id}
        noun="người dùng"
        empty={{ title: 'Không tìm thấy người dùng.', text: 'Hãy đổi bộ lọc để xem thêm.', icon: Users }}
        onPage={setPage}
      />
      {editing && <UserDialog key={editing === 'new' ? 0 : editing.id} user={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function UserDialog({ user, onClose }: { user: PortalUser | null; onClose: () => void }) {
  const self = useSessionUser()?.id === user?.id
  const departments = useDepartmentList()
  const save = useSaveUser()
  const [email, setEmail] = useState(user?.email ?? '')
  const [values, setValues] = useState<UserValues>({
    fullName: user?.fullName ?? '',
    phone: user?.phone ?? null,
    departmentId: user?.departmentId ?? null,
    role: user?.role ?? 'RECRUITER',
    status: user?.status ?? 'ACTIVE',
  })
  const change = (next: Partial<UserValues>) => setValues((current) => ({ ...current, ...next }))
  return (
    <FormDialog
      title={user ? `Sửa ${user.fullName}` : 'Thêm người dùng'}
      submitLabel="Lưu"
      disabled={!values.fullName.trim() || !email.trim()}
      pending={save.isPending}
      error={save.error}
      onClose={onClose}
      onSubmit={() =>
        save.mutate(
          { user, email: email.trim(), values: { ...values, fullName: values.fullName.trim(), phone: values.phone?.trim() || null } },
          {
            onSuccess: () => {
              toast.success('Đã lưu người dùng.')
              onClose()
            },
          },
        )
      }
    >
      <Field label="Họ và tên" required>
        {(control) => <Input {...control} maxLength={255} value={values.fullName} onChange={(event) => change({ fullName: event.target.value })} />}
      </Field>
      <Field label="Địa chỉ email" required>
        {(control) => <Input {...control} type="email" maxLength={255} readOnly={!!user} value={email} onChange={(event) => setEmail(event.target.value)} />}
      </Field>
      <Field label="Số điện thoại">{(control) => <Input {...control} type="tel" maxLength={30} value={values.phone ?? ''} onChange={(event) => change({ phone: event.target.value })} />}</Field>
      <Field label="Phòng ban">
        {(control) => (
          <Select
            {...control}
            value={String(values.departmentId ?? NONE)}
            onValueChange={(value) => change({ departmentId: value === NONE ? null : Number(value) })}
            options={[{ value: NONE, label: 'Không' }, ...(departments.data ?? []).map((item) => ({ value: String(item.id), label: item.name }))]}
          />
        )}
      </Field>
      <Field label="Vai trò" required hint={self ? 'Bạn không thể đổi vai trò hoặc trạng thái của chính mình.' : undefined}>
        {(control) => <Select {...control} disabled={self} value={values.role} onValueChange={(value) => change({ role: value as Role })} options={ROLES} />}
      </Field>
      {user && (
        <Field label="Trạng thái" required>
          {(control) => <Select {...control} disabled={self} value={values.status} onValueChange={(value) => change({ status: value as UserStatus })} options={STATUSES} />}
        </Field>
      )}
    </FormDialog>
  )
}
