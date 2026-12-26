import { Plus, Search, Users } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Badge, type Tone } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTable, type Column } from '@/components/ui/data-table'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { FormDialog } from '@/features/pipeline/form-dialog'
import { humanize } from '@/lib/format'
import { useSessionUser, type Role } from '@/lib/session'
import { useUrlFilters } from '@/lib/use-url-filters'
import { useDepartmentList, useSaveUser, useUsers, type PortalUser, type UserStatus, type UserValues } from './api'

const ALL = 'all'
const NONE = 'none'
const options = (values: string[]) => values.map((value) => ({ value, label: humanize(value) }))
const ROLES = options(['RECRUITER', 'HIRING_MANAGER', 'ADMIN', 'CANDIDATE'])
const STATUSES = options(['ACTIVE', 'INACTIVE', 'LOCKED'])
const TONE: Record<UserStatus, Tone> = { ACTIVE: 'good', INACTIVE: 'neutral', LOCKED: 'bad' }

/** UC-04.2 */
export function UsersPage() {
  const { values, set, page, setPage } = useUrlFilters('keyword', 'role', 'status')
  const [keyword, setKeyword] = useState(values.keyword)
  const [editing, setEditing] = useState<PortalUser | 'new' | null>(null)
  const columns: Column<PortalUser>[] = [
    {
      header: 'Name',
      cell: (user) => (
        <>
          <p className="font-medium">{user.fullName}</p>
          <p className="text-xs text-muted-foreground">{user.email}</p>
        </>
      ),
    },
    { header: 'Role', cell: (user) => humanize(user.role) },
    { header: 'Signs in with', cell: (user) => humanize(user.authProvider) },
    { header: 'Status', cell: (user) => <Badge tone={TONE[user.status]}>{humanize(user.status)}</Badge> },
    {
      header: 'Actions',
      right: true,
      cell: (user) => (
        <Button size="sm" variant="ghost" aria-label={`Edit ${user.fullName}`} onClick={() => setEditing(user)}>
          Edit
        </Button>
      ),
    },
  ]
  return (
    <>
      <PageHeader title="Users and roles" description="People sign in with their Google account. Add their address here first to give them a role.">
        <Button onClick={() => setEditing('new')}>
          <Plus /> Add user
        </Button>
      </PageHeader>
      <section aria-label="Filters" className="flex flex-wrap gap-3">
        <form
          role="search"
          className="relative w-64"
          onSubmit={(event) => {
            event.preventDefault()
            set('keyword', keyword.trim())
          }}
        >
          <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
          <Input aria-label="Search users" placeholder="Name or email" className="pl-9" value={keyword} onChange={(event) => setKeyword(event.target.value)} onBlur={() => set('keyword', keyword.trim())} />
        </form>
        <div className="w-44">
          <Select aria-label="Role" value={values.role || ALL} onValueChange={(value) => set('role', value === ALL ? '' : value)} options={[{ value: ALL, label: 'All roles' }, ...ROLES]} />
        </div>
        <div className="w-40">
          <Select aria-label="Status" value={values.status || ALL} onValueChange={(value) => set('status', value === ALL ? '' : value)} options={[{ value: ALL, label: 'Any status' }, ...STATUSES]} />
        </div>
      </section>
      <DataTable
        columns={columns}
        query={useUsers({ ...values, page })}
        rowKey={(user) => user.id}
        noun="users"
        empty={{ title: 'No users found.', text: 'Change the filters to see more.', icon: Users }}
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
      title={user ? `Edit ${user.fullName}` : 'Add user'}
      submitLabel="Save"
      disabled={!values.fullName.trim() || !email.trim()}
      pending={save.isPending}
      error={save.error}
      onClose={onClose}
      onSubmit={() =>
        save.mutate(
          { user, email: email.trim(), values: { ...values, fullName: values.fullName.trim(), phone: values.phone?.trim() || null } },
          {
            onSuccess: () => {
              toast.success('User saved.')
              onClose()
            },
          },
        )
      }
    >
      <Field label="Full name" required>
        {(control) => <Input {...control} maxLength={255} value={values.fullName} onChange={(event) => change({ fullName: event.target.value })} />}
      </Field>
      <Field label="Email address" required>
        {(control) => <Input {...control} type="email" maxLength={255} readOnly={!!user} value={email} onChange={(event) => setEmail(event.target.value)} />}
      </Field>
      <Field label="Phone">{(control) => <Input {...control} type="tel" maxLength={30} value={values.phone ?? ''} onChange={(event) => change({ phone: event.target.value })} />}</Field>
      <Field label="Team or unit">
        {(control) => (
          <Select
            {...control}
            value={String(values.departmentId ?? NONE)}
            onValueChange={(value) => change({ departmentId: value === NONE ? null : Number(value) })}
            options={[{ value: NONE, label: 'None' }, ...(departments.data ?? []).map((item) => ({ value: String(item.id), label: item.name }))]}
          />
        )}
      </Field>
      <Field label="Role" required hint={self ? 'You cannot change your own role or status.' : undefined}>
        {(control) => <Select {...control} disabled={self} value={values.role} onValueChange={(value) => change({ role: value as Role })} options={ROLES} />}
      </Field>
      {user && (
        <Field label="Status" required>
          {(control) => <Select {...control} disabled={self} value={values.status} onValueChange={(value) => change({ status: value as UserStatus })} options={STATUSES} />}
        </Field>
      )}
    </FormDialog>
  )
}
