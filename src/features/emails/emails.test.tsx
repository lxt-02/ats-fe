import { screen, within } from '@testing-library/react'
import { http } from 'msw'
import { expect, it } from 'vitest'
import { API, fail } from '@/mocks/identity'
import { open } from '@/test/open'
import { server } from '@/test/setup'

const LOAD = { timeout: 5000 }

it('sends a decision to several candidates and says who was skipped', async () => {
  const user = open('/applications?jobId=1')
  await user.click(await screen.findByLabelText('Select Candidate Six', {}, LOAD))
  await user.click(screen.getByLabelText('Select Candidate One'))
  await user.click(screen.getByRole('button', { name: 'Send decision (2)' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Send' }))
  expect(await screen.findByText(/1 email is being sent\. Skipped 1: The stage does not match/)).toBeInTheDocument()
})

it('opens a notification and marks it as read', async () => {
  const user = open('/jobs')
  await user.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }, LOAD))
  await user.click(await screen.findByRole('button', { name: /New application/ }))
  expect(await screen.findByRole('heading', { name: /Candidate One/ }, LOAD)).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Notifications' })).toBeInTheDocument()
})

it('keeps the application usable when the email service is down', async () => {
  server.use(http.get(`${API}/email-logs`, () => fail(502, 'Bad gateway')))
  open('/applications/1')
  expect(await screen.findByText('The email service is not available at the moment.', {}, LOAD)).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /Candidate One/ })).toBeInTheDocument()
})

it('needs a click on the page, not only the link, to decide on a shared profile', async () => {
  const user = open('/hm-actions/1?decision=REJECT')
  await user.click(await screen.findByRole('button', { name: 'Reject' }, LOAD))
  expect(await screen.findByRole('alert')).toHaveTextContent('A reason is required')
  await user.type(screen.getByLabelText('Comment'), 'Not enough experience')
  await user.click(screen.getByRole('button', { name: 'Reject' }))
  expect(await screen.findByText('Thank you, your decision has been recorded.')).toBeInTheDocument()
})
