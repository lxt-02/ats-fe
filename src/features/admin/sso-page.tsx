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
      <PageHeader title="Single sign-on" description="Staff sign in with the providers that are on. The connection is checked when you save, and the change applies to the next sign-in." />
      <Loaded query={query} noun="settings">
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
          { onSuccess: () => toast.success(`${providerName} sign-in saved.`), onError: toastError },
        )
      }}
    >
      <p>{configuration ? <Badge tone={configuration.active ? 'good' : 'neutral'}>{configuration.active ? 'On' : 'Off'}</Badge> : <Badge>Not set up</Badge>}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {field('clientId', 'Client ID', undefined, true)}
        {field('clientSecretRef', 'Client secret reference', 'Name of the environment variable on the server that holds the secret. It starts with ATS_SSO_.')}
        {field('issuerUri', 'Issuer address', example && `For example ${example}`, true)}
        {field('redirectUri', 'Redirect address', 'Add the same address at the provider.')}
        {field('scopes', 'Scopes')}
      </div>
      <div className="flex gap-2">
        <Button type="submit" variant={configuration ? 'default' : 'outline-primary'} loading={save.isPending}>
          {configuration ? 'Save' : 'Set up'}
        </Button>
        {configuration && (
          <Button
            variant="outline"
            loading={change.isPending}
            onClick={() => change.mutate({ id: configuration.id, active: !configuration.active }, { onSuccess: () => toast.success(`${providerName} sign-in is ${configuration.active ? 'off' : 'on'}.`), onError: toastError })}
          >
            {configuration.active ? 'Turn off' : 'Turn on'}
          </Button>
        )}
        {configuration && (
          <Button variant="ghost" className="text-destructive" onClick={() => setRemoving(true)}>
            Remove
          </Button>
        )}
      </div>
      {removing && (
        <FormDialog
          title={`Remove ${providerName} sign-in?`}
          description="Nobody can sign in with it any more, including you. Make sure another way works first."
          submitLabel="Remove"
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
