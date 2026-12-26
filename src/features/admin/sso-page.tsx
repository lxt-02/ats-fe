import { useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Loaded } from '@/components/ui/loaded'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { FormDialog } from '@/features/pipeline/form-dialog'
import { ApiError } from '@/lib/api'
import { toastError } from '@/lib/use-write'
import { useRemoveSso, useSaveSso, useSsoConfigurations, useSwitchSso, type SsoConfiguration, type SsoProvider } from './api'

const PROVIDERS: Record<SsoProvider, { name: string; issuer: string; example?: string }> = {
  AZURE_AD: { name: 'Microsoft Entra ID (Azure AD)', issuer: '', example: 'https://login.microsoftonline.com/<tenant>/v2.0' },
  GOOGLE: { name: 'Google Workspace', issuer: 'https://accounts.google.com' },
  KEYCLOAK: { name: 'Keycloak', issuer: '', example: 'https://<host>/realms/<realm>' },
}

/** Which field a refused rule is about */
const RULE_FIELDS: Record<string, string> = { SSO_R2: 'clientSecretRef', SSO_R3: 'issuerUri', SSO_R4: 'issuerUri', SSO_R5: 'clientSecretRef' }

/** UC-04.1 */
export function SsoPage() {
  const query = useSsoConfigurations()
  return (
    <>
      <PageHeader title="Đăng nhập công ty (SSO)" description="Nhân viên đăng nhập bằng các nhà cung cấp đang bật. Kết nối được kiểm tra khi bạn lưu và áp dụng từ lần đăng nhập kế tiếp." />
      <Loaded query={query} noun="cài đặt">
        {(configurations) =>
          (Object.keys(PROVIDERS) as SsoProvider[]).map((provider) => {
            const mine = configurations.filter((item) => item.providerType === provider)
            // A provider that was never set up has one empty form.
            return (mine.length > 0 ? mine : [null]).map((configuration) => (
              <Panel key={configuration?.id ?? provider} title={PROVIDERS[provider].name}>
                <SsoForm provider={provider} configuration={configuration} />
              </Panel>
            ))
          })
        }
      </Loaded>
    </>
  )
}

function SsoForm({ provider, configuration }: { provider: SsoProvider; configuration: SsoConfiguration | null }) {
  const { name: providerName, issuer, example } = PROVIDERS[provider]
  const [values, setValues] = useState({
    clientId: configuration?.clientId ?? '',
    clientSecretRef: configuration?.clientSecretRef ?? '',
    issuerUri: configuration?.issuerUri ?? issuer,
    redirectUri: configuration?.redirectUri ?? `${window.location.origin}/auth/sso/callback`,
    scopes: configuration?.scopes.join(' ') ?? 'openid profile email',
  })
  const [removing, setRemoving] = useState(false)
  const save = useSaveSso()
  const remove = useRemoveSso()
  const change = useSwitchSso()
  const refusedField = save.error instanceof ApiError && save.error.rule ? RULE_FIELDS[save.error.rule] : undefined
  const field = (name: keyof typeof values, label: string, hint?: string, required = false) => (
    <Field label={label} hint={hint} required={required} error={refusedField === name ? save.error?.message : undefined}>
      {(control) => <Input {...control} required={required} maxLength={500} value={values[name]} onChange={(event) => setValues({ ...values, [name]: event.target.value })} />}
    </Field>
  )
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate(
          {
            providerType: provider,
            id: configuration?.id,
            clientId: values.clientId.trim(),
            clientSecretRef: values.clientSecretRef.trim() || null,
            issuerUri: values.issuerUri.trim(),
            redirectUri: values.redirectUri.trim() || null,
            scopes: values.scopes.split(/[\s,]+/).filter(Boolean),
          },
          { onSuccess: () => toast.success(`Đã lưu đăng nhập ${providerName}.`), onError: toastError },
        )
      }}
    >
      <p>{configuration ? <Badge tone={configuration.active ? 'good' : 'neutral'}>{configuration.active ? 'Đang bật' : 'Đang tắt'}</Badge> : <Badge>Chưa cấu hình</Badge>}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {field('clientId', 'Mã ứng dụng (Client ID)', undefined, true)}
        {field('clientSecretRef', 'Tên biến chứa mã bí mật', 'Tên biến môi trường trên máy chủ chứa client secret, bắt đầu bằng ATS_SSO_. Không nhập chính mã bí mật.')}
        {field('issuerUri', 'Địa chỉ nhà cung cấp (Issuer)', example && `Ví dụ ${example}`, true)}
        {field('redirectUri', 'Địa chỉ quay về', 'Khai báo cùng địa chỉ này ở nhà cung cấp.')}
        {field('scopes', 'Phạm vi (Scopes)')}
      </div>
      <div className="flex gap-2">
        <Button type="submit" variant={configuration ? 'default' : 'outline-primary'} loading={save.isPending}>
          {configuration ? 'Lưu' : 'Cấu hình'}
        </Button>
        {configuration && (
          <Button
            variant="outline"
            loading={change.isPending}
            onClick={() => change.mutate({ id: configuration.id, active: !configuration.active }, { onSuccess: () => toast.success(`Đã ${configuration.active ? 'tắt' : 'bật'} đăng nhập ${providerName}.`), onError: toastError })}
          >
            {configuration.active ? 'Tắt' : 'Bật'}
          </Button>
        )}
        {configuration && (
          <Button variant="ghost" className="text-destructive" onClick={() => setRemoving(true)}>
            Gỡ bỏ
          </Button>
        )}
      </div>
      {removing && (
        <FormDialog
          title={`Gỡ đăng nhập ${providerName}?`}
          description="Sẽ không ai đăng nhập bằng cách này được nữa, kể cả bạn. Hãy chắc chắn còn cách đăng nhập khác."
          submitLabel="Gỡ bỏ"
          destructive
          pending={remove.isPending}
          error={remove.error}
          onClose={() => {
            setRemoving(false)
            remove.reset()
          }}
          onSubmit={() => remove.mutate(configuration!.id)}
        />
      )}
    </form>
  )
}
