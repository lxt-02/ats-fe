import { cleanup, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { request } from '@/lib/api'
import { businessToday } from '@/lib/format'
import { actAs } from '@/mocks/identity'
import { open } from '@/test/open'
import type { Offer } from './api'

const LOAD = { timeout: 5000 }
const inDays = (days: number) => new Date(Date.parse(businessToday()) + days * 86_400_000).toISOString().slice(0, 10)

async function fill(user: ReturnType<typeof open>, salary: string, start: string) {
  await user.click(await screen.findByRole('button', { name: 'Create offer' }, LOAD))
  await user.type(await screen.findByLabelText(/^Base salary/), salary)
  await user.type(screen.getByLabelText(/^Start date/), start)
}

it('saves an incomplete draft but does not submit it', async () => {
  const user = open('/applications/7')
  await user.click(await screen.findByRole('button', { name: 'Create offer' }, LOAD))
  await user.click(await screen.findByRole('button', { name: 'Submit for approval' }))
  expect(await screen.findAllByText('This field is required.')).toHaveLength(2)
  await user.click(screen.getByRole('button', { name: 'Save draft' }))
  expect(await screen.findByRole('button', { name: 'Discard' })).toBeInTheDocument()
})

it('refuses a start date within the validity', async () => {
  const user = open('/applications/7')
  await fill(user, '30000000', inDays(5))
  await user.click(screen.getByRole('button', { name: 'Submit for approval' }))
  expect(await screen.findByText(/later than the last day of validity/)).toBeInTheDocument()
})

it('names the HR director when the salary is above the job maximum', async () => {
  const user = open('/applications/7')
  await fill(user, '50000000', inDays(30))
  expect(await screen.findByText(/HR director:/)).toBeInTheDocument()
})

it('goes from draft to hired', async () => {
  let user = open('/applications/7')
  await fill(user, '30000000', inDays(30))
  await user.click(screen.getByRole('button', { name: 'Submit for approval' }))
  expect(await screen.findByText('Pending approval')).toBeInTheDocument()
  cleanup()

  actAs('HIRING_MANAGER')
  const [pending] = await request<Offer[]>('/offers/pending-approvals')
  await request(`/offers/${pending.id}/decision`, { method: 'POST', body: { decision: 'APPROVE' } })
  actAs('RECRUITER')
  await request(`/offers/${pending.id}/send`, { method: 'POST' })

  user = open(`/offers/${pending.id}`, 'RECRUITER', { keepData: true })
  await user.click(await screen.findByRole('button', { name: 'Accept offer' }, LOAD))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Accept offer' }))
  expect(await screen.findByText(/You accepted this offer/)).toBeInTheDocument()
})

it('rejects the candidate together with the offer only with a reason', async () => {
  const user = open('/applications/7')
  await user.click(await screen.findByRole('button', { name: 'Create offer' }, LOAD))
  await user.click(await screen.findByRole('button', { name: 'Save draft' }))
  await user.click(await screen.findByRole('button', { name: 'Discard' }))
  const dialog = within(screen.getByRole('dialog'))
  await user.click(dialog.getByLabelText('Also reject the candidate'))
  expect(dialog.getByRole('button', { name: 'Discard' })).toBeDisabled()
  await user.type(dialog.getByLabelText(/^Reason/), 'Position was cancelled')
  await user.click(dialog.getByRole('button', { name: 'Discard' }))
  expect(await screen.findByRole('button', { name: 'Reopen' })).toBeInTheDocument()
})
