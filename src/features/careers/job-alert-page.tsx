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
      <AccountCard title="Bạn sẽ không nhận email việc làm nữa" description="Bạn có thể đăng ký lại ở trang việc đang tuyển.">
        <OpenPositions />
      </AccountCard>
    )
  }
  if (error) {
    return (
      <AccountCard title="Link này không dùng được" description="Link có thể đã cũ, hoặc bạn đã ngừng nhận email.">
        <FormProblem>{errorMessage(error)}</FormProblem>
        <OpenPositions />
      </AccountCard>
    )
  }
  if (!alert) return <Skeleton className="mx-auto my-14 h-40 max-w-md" />

  const scope = describeAlert(alert)
  return (
    <AccountCard title={alert.active ? 'Bạn đang nhận tin việc làm' : 'Xác nhận nhận tin việc làm'} description={`${alert.email} ${alert.active ? 'nhận' : 'sẽ nhận'} email khi có việc mới${scope ? ` về ${scope}` : ''}.`}>
      {problem && <FormProblem>{errorMessage(problem)}</FormProblem>}
      <div className="flex flex-wrap gap-2">
        {!alert.active && (
          <Button loading={confirm.isPending} onClick={() => confirm.mutate()}>
            Xác nhận
          </Button>
        )}
        <Button variant="outline" loading={stop.isPending} onClick={() => stop.mutate()}>
          {alert.active ? 'Ngừng nhận email' : 'Tôi không muốn nhận'}
        </Button>
      </div>
    </AccountCard>
  )
}

const OpenPositions = () => (
  <Button asChild variant="outline" className="justify-self-start">
    <Link to="/careers">Xem việc đang tuyển</Link>
  </Button>
)
