import { zodResolver } from '@hookform/resolvers/zod'
import { Download } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useParams } from 'react-router'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { AccountCard, FormProblem } from '@/features/account/account-card'
import { email } from '@/features/account/password-schema'
import { FormDialog } from '@/features/pipeline/form-dialog'
import { errorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { saveFile } from '@/lib/save-file'
import { usePersonalData, usePersonalDataAction, useRequestDataLink } from './api'

/** UC-01.14, step 1: the answer is the same for known and unknown addresses. */
export function RequestDataLinkPage() {
  const send = useRequestDataLink()
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(z.object({ email })), defaultValues: { email: '' } })
  return (
    <AccountCard title="My personal data" description="Get a copy of the data from your applications, or have it removed. We email you a link to confirm that the address is yours.">
      {send.data ? (
        <p role="status">{send.data.message}</p>
      ) : (
        <form noValidate className="grid gap-4" onSubmit={handleSubmit((values) => send.mutate(values.email))}>
          <Field label="Email address of your application" error={formState.errors.email?.message}>
            {(control) => <Input {...control} {...register('email')} type="email" autoComplete="email" />}
          </Field>
          {send.error && <FormProblem>{errorMessage(send.error)}</FormProblem>}
          <Button type="submit" loading={send.isPending}>
            Send link
          </Button>
        </form>
      )}
    </AccountCard>
  )
}

/** Steps 4 to 6. The link works for one choice. */
export function PersonalDataPage() {
  const token = useParams().token!
  const { data, error } = usePersonalData(token)
  const [dialog, setDialog] = useState<'erase' | 'withdraw-talent-pool' | null>(null)
  const [exported, setExported] = useState(false)
  const action = usePersonalDataAction(token)

  if (error) {
    return (
      <AccountCard title="My personal data">
        <FormProblem>{errorMessage(error)}</FormProblem>
        <Button asChild className="justify-self-start">
          <Link to="/personal-data">Request a new link</Link>
        </Button>
      </AccountCard>
    )
  }
  if (!data) return <Skeleton className="mx-auto my-14 h-64 max-w-md" />
  if (action.data || exported) {
    return (
      <AccountCard title="My personal data">
        <p role="status">{action.data?.message ?? 'Your download has started. This link cannot be used again.'}</p>
      </AccountCard>
    )
  }
  const erasing = dialog === 'erase'
  return (
    <AccountCard title="My personal data" description={`Choose one option. The link works once, until ${formatDateTime(data.linkExpiresAt)} (GMT+7).`}>
      <Choice title="Get a copy" text="Download everything we store about you as a ZIP file.">
        <Button
          variant="outline"
          onClick={() => void saveFile(`/public/personal-data/${token}/export`, 'personal-data.zip', { method: 'POST', anonymous: true }).then(setExported)}
        >
          <Download /> Download
        </Button>
      </Choice>
      {data.inTalentPool && (
        <Choice title="Stop job suggestions" text="We no longer contact you about other jobs. Your current applications go on.">
          <Button variant="outline" onClick={() => setDialog('withdraw-talent-pool')}>
            Withdraw consent
          </Button>
        </Choice>
      )}
      <Choice title="Remove my data" text="Your open applications end, and your name, contact details and CV are removed for good.">
        <Button variant="outline" className="text-destructive" onClick={() => setDialog('erase')}>
          Remove my data
        </Button>
      </Choice>
      {dialog && (
        <FormDialog
          title={erasing ? 'Remove your data?' : 'Stop job suggestions?'}
          description={erasing ? 'Your open applications and offers end. This cannot be undone.' : undefined}
          submitLabel={erasing ? 'Remove my data' : 'Withdraw consent'}
          destructive={erasing}
          pending={action.isPending}
          error={action.error}
          onClose={() => {
            setDialog(null)
            action.reset()
          }}
          onSubmit={() => action.mutate(dialog)}
        />
      )}
    </AccountCard>
  )
}

function Choice({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="grid justify-items-start gap-3 rounded-xl border bg-card p-5 shadow-xs">
      <div className="grid gap-1">
        <h2 className="font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
      {children}
    </section>
  )
}
