import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { open } from '@/test/open'
import { server } from '@/test/setup'

const LOAD = { timeout: 5000 }

it('subscribes to new jobs that match the search', async () => {
  let sent: unknown
  server.use(
    http.post('*/api/v1/public/job-alerts', async ({ request }) => {
      sent = await request.json()
      return HttpResponse.json({ result: 'OK', code: 202, message: 'Check your email.' }, { status: 202 })
    }),
  )
  const user = open('/careers?q=engineer', 'CANDIDATE')
  await user.type(await screen.findByLabelText('Email address', {}, LOAD), 'someone')
  await user.click(screen.getByRole('button', { name: 'Notify me' }))
  expect(await screen.findByText('Please enter a valid email address.')).toBeInTheDocument()
  await user.type(screen.getByLabelText('Email address'), '@example.com')
  await user.click(screen.getByRole('button', { name: 'Notify me' }))
  expect(await screen.findByText('Check your email.')).toBeInTheDocument()
  expect(sent).toEqual({ email: 'someone@example.com', keyword: 'engineer', departmentId: null, location: null })
})

it('confirms and stops the emails from the link', async () => {
  const user = open('/job-alerts/abc', 'CANDIDATE')
  await user.click(await screen.findByRole('button', { name: 'Confirm' }, LOAD))
  await user.click(await screen.findByRole('button', { name: 'Stop these emails' }))
  await waitFor(() => expect(screen.getByRole('heading', { name: 'You will get no more job emails' })).toBeInTheDocument())
})
