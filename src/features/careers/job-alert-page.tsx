import { Link, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AccountCard, FormProblem } from '@/features/account/account-card'
import { errorMessage } from '@/lib/api'
import { describeAlert, useConfirmJobAlert, useJobAlert, useStopJobAlert } from './api'

/** Opened from an email. Nothing changes without a click, because mail scanners open links too. */
export function JobAlertPage() {
  const { token = '' } = useParams()
  const { data: alert, error } = useJobAlert(token)
  const confirm = useConfirmJobAlert(token)
  const stop = useStopJobAlert(token)
  const problem = confirm.error ?? stop.error

  if (stop.isSuccess) {
    return (
      <AccountCard title="You will get no more job emails" description="You can subscribe again on the list of open positions.">
        <OpenPositions />
      </AccountCard>
    )
  }
  if (error) {
    return (
      <AccountCard title="This link does not work" description="It may be too old, or the emails were stopped already.">
        <FormProblem>{errorMessage(error)}</FormProblem>
        <OpenPositions />
      </AccountCard>
    )
  }
  if (!alert) return <Skeleton className="mx-auto my-14 h-40 max-w-md" />

  const scope = describeAlert(alert)
  return (
    <AccountCard title={alert.active ? 'You get new jobs by email' : 'Confirm your job emails'} description={`${alert.email} ${alert.active ? 'gets' : 'will get'} an email when a job${scope ? ` for ${scope}` : ''} opens.`}>
      {problem && <FormProblem>{errorMessage(problem)}</FormProblem>}
      <div className="flex flex-wrap gap-2">
        {!alert.active && (
          <Button loading={confirm.isPending} onClick={() => confirm.mutate()}>
            Confirm
          </Button>
        )}
        <Button variant="outline" loading={stop.isPending} onClick={() => stop.mutate()}>
          {alert.active ? 'Stop these emails' : 'I do not want these emails'}
        </Button>
      </div>
    </AccountCard>
  )
}

const OpenPositions = () => (
  <Button asChild variant="outline" className="justify-self-start">
    <Link to="/careers">See open positions</Link>
  </Button>
)
