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
  await user.click(await screen.findByRole('button', { name: 'Tạo thư mời' }, LOAD))
  await user.type(await screen.findByLabelText(/^Lương cơ bản/), salary)
  await user.type(screen.getByLabelText(/^Ngày bắt đầu/), start)
}

it('saves an incomplete draft but does not submit it', async () => {
  const user = open('/applications/7')
  await user.click(await screen.findByRole('button', { name: 'Tạo thư mời' }, LOAD))
  await user.click(await screen.findByRole('button', { name: 'Gửi duyệt' }))
  expect(await screen.findAllByText('Vui lòng nhập ô này.')).toHaveLength(2)
  await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }))
  expect(await screen.findByRole('button', { name: 'Bỏ bản nháp' })).toBeInTheDocument()
})

it('refuses a start date within the validity', async () => {
  const user = open('/applications/7')
  await fill(user, '30000000', inDays(5))
  await user.click(screen.getByRole('button', { name: 'Gửi duyệt' }))
  expect(await screen.findByText(/phải sau ngày hết hiệu lực/)).toBeInTheDocument()
})

it('names the HR director when the salary is above the job maximum', async () => {
  const user = open('/applications/7')
  await fill(user, '50000000', inDays(30))
  expect(await screen.findByText(/Giám đốc nhân sự:/)).toBeInTheDocument()
})

it('goes from draft to hired', async () => {
  let user = open('/applications/7')
  await fill(user, '30000000', inDays(30))
  await user.click(screen.getByRole('button', { name: 'Gửi duyệt' }))
  expect(await screen.findByText('Chờ duyệt')).toBeInTheDocument()
  cleanup()

  actAs('HIRING_MANAGER')
  const [pending] = await request<Offer[]>('/offers/pending-approvals')
  await request(`/offers/${pending.id}/decision`, { method: 'POST', body: { decision: 'APPROVE' } })
  actAs('RECRUITER')
  await request(`/offers/${pending.id}/send`, { method: 'POST' })

  user = open(`/offers/${pending.id}`, 'RECRUITER', { keepData: true })
  await user.click(await screen.findByRole('button', { name: 'Nhận việc' }, LOAD))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Nhận việc' }))
  expect(await screen.findByText(/đã nhận/)).toBeInTheDocument()
})

it('rejects the candidate together with the offer only with a reason', async () => {
  const user = open('/applications/7')
  await user.click(await screen.findByRole('button', { name: 'Tạo thư mời' }, LOAD))
  await user.click(await screen.findByRole('button', { name: 'Lưu bản nháp' }))
  await user.click(await screen.findByRole('button', { name: 'Bỏ bản nháp' }))
  const dialog = within(screen.getByRole('dialog'))
  await user.click(dialog.getByLabelText('Loại luôn ứng viên này'))
  expect(dialog.getByRole('button', { name: 'Bỏ bản nháp' })).toBeDisabled()
  await user.type(dialog.getByLabelText(/^Lý do/), 'Position was cancelled')
  await user.click(dialog.getByRole('button', { name: 'Bỏ bản nháp' }))
  expect(await screen.findByRole('button', { name: 'Mở lại đơn' })).toBeInTheDocument()
})
