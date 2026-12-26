import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Loaded } from '@/components/ui/loaded'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { CURRENCIES } from '@/features/jobs/types'
import { toastError } from '@/lib/use-write'
import { useOfferPolicy, useSaveOfferPolicy, type OfferPolicy } from './api'

/** UC-04.7 */
export function OfferPolicyPage() {
  return (
    <>
      <PageHeader title="Offer approval" description="The hiring manager approves every offer. The HR director also approves offers above the salary of the job, or above these limits when the job has no maximum." />
      <Loaded query={useOfferPolicy()} noun="settings">
        {(policy) => <PolicyForm policy={policy} />}
      </Loaded>
    </>
  )
}

function PolicyForm({ policy }: { policy: OfferPolicy }) {
  const [email, setEmail] = useState(policy.hrDirectorEmail ?? '')
  const [days, setDays] = useState(policy.defaultValidityDays)
  const [limits, setLimits] = useState(policy.limits)
  const save = useSaveOfferPolicy()
  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate({ hrDirectorEmail: email.trim(), defaultValidityDays: days, limits }, { onSuccess: () => toast.success('Offer approval saved. It applies to offers submitted from now on.'), onError: toastError })
      }}
    >
      <Panel title="Approval">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email address of the HR director" required hint="Gets a link to decide, no account needed">
            {(control) => <Input {...control} type="email" required maxLength={255} value={email} onChange={(event) => setEmail(event.target.value)} />}
          </Field>
          <Field label="Default validity (days)" required hint="1 to 14, counted from sending">
            {(control) => <Input {...control} type="number" required min={1} max={14} value={days || ''} onChange={(event) => setDays(event.target.valueAsNumber || 0)} />}
          </Field>
        </div>
      </Panel>
      <Panel title="Salary limits per month">
        <p className="text-sm text-muted-foreground">Leave a currency empty to always ask the HR director.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {CURRENCIES.map((currency) => (
            <Field key={currency} label={currency}>
              {(control) => (
                <Input
                  {...control}
                  type="number"
                  min={1}
                  value={limits[currency] ?? ''}
                  onChange={(event) => setLimits({ ...limits, [currency]: event.target.value === '' ? undefined : event.target.valueAsNumber })}
                />
              )}
            </Field>
          ))}
        </div>
      </Panel>
      <Button type="submit" className="justify-self-start" loading={save.isPending}>
        Save
      </Button>
    </form>
  )
}
