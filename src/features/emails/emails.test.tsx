import { screen, within } from '@testing-library/react'
import { http } from 'msw'
import { expect, it } from 'vitest'
import { API, fail } from '@/mocks/identity'
import { open } from '@/test/open'
import { server } from '@/test/setup'

const LOAD = { timeout: 5000 }

it('sends a decision to several candidates and says who was skipped', async () => {
  const user = open('/applications?jobId=1')
  await user.click(await screen.findByLabelText('Chọn Candidate Six', {}, LOAD))
  await user.click(screen.getByLabelText('Chọn Candidate One'))
  await user.click(screen.getByRole('button', { name: 'Gửi kết quả' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Gửi' }))
  expect(await screen.findByText(/Đang gửi 1 email\. Bỏ qua 1: Ứng viên chưa bị loại/)).toBeInTheDocument()
})

it('opens a notification and marks it as read', async () => {
  const user = open('/jobs')
  await user.click(await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' }, LOAD))
  await user.click(await screen.findByRole('button', { name: /Ứng viên được chuyển tin/ }))
  expect(await screen.findByRole('heading', { name: /Candidate One/ }, LOAD)).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Thông báo' })).toBeInTheDocument()
})

it('keeps the application usable when the email service is down', async () => {
  server.use(http.get(`${API}/email-logs`, () => fail(502, 'Bad gateway')))
  open('/applications/1')
  expect(await screen.findByText('Hiện chưa kết nối được với dịch vụ email.', {}, LOAD)).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /Candidate One/ })).toBeInTheDocument()
})

it('needs a click on the page, not only the link, to decide on a shared profile', async () => {
  const user = open('/hm-actions/1?decision=REJECT')
  await user.click(await screen.findByRole('button', { name: 'Từ chối' }, LOAD))
  expect(await screen.findByRole('alert')).toHaveTextContent('Hãy nhập lý do loại ứng viên.')
  await user.type(screen.getByLabelText('Nhận xét'), 'Not enough experience')
  await user.click(screen.getByRole('button', { name: 'Từ chối' }))
  expect(await screen.findByText('Cảm ơn bạn, quyết định đã được ghi lại.')).toBeInTheDocument()
})
