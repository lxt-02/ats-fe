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
  await user.type(await screen.findByLabelText('Địa chỉ email', {}, LOAD), 'someone')
  await user.click(screen.getByRole('button', { name: 'Nhận tin' }))
  expect(await screen.findByText('Địa chỉ email không hợp lệ.')).toBeInTheDocument()
  await user.type(screen.getByLabelText('Địa chỉ email'), '@example.com')
  await user.click(screen.getByRole('button', { name: 'Nhận tin' }))
  expect(await screen.findByText('Check your email.')).toBeInTheDocument()
  expect(sent).toEqual({ email: 'someone@example.com', keyword: 'engineer', departmentId: null, location: null })
})

it('confirms and stops the emails from the link', async () => {
  const user = open('/job-alerts/abc', 'CANDIDATE')
  await user.click(await screen.findByRole('button', { name: 'Xác nhận' }, LOAD))
  await user.click(await screen.findByRole('button', { name: 'Ngừng nhận email' }))
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Bạn sẽ không nhận email việc làm nữa' })).toBeInTheDocument())
})
