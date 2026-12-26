import { screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { open } from '@/test/open'

const LOAD = { timeout: 5000 }

it('needs a reason to reject, then offers to reopen', async () => {
  const user = open('/applications/2')
  await user.click(await screen.findByRole('button', { name: 'Loại' }, LOAD))
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getByRole('button', { name: 'Loại' })).toBeDisabled()
  await user.type(dialog.getByLabelText(/^Lý do/), 'Not enough experience')
  await user.click(dialog.getByRole('button', { name: 'Loại' }))
  expect(await screen.findByRole('button', { name: 'Mở lại đơn' })).toBeInTheDocument()
  expect(screen.getByText('Not enough experience')).toBeInTheDocument()
})

it('moves on by importing the technical result', async () => {
  const user = open('/applications/4')
  await user.click(await screen.findByRole('button', { name: 'Nhập kết quả phỏng vấn' }, LOAD))
  await user.upload(await screen.findByLabelText('Kéo thả phiếu phỏng vấn vào đây'), new File(['x'], 'notes.xlsx'))
  await user.click(screen.getByRole('button', { name: 'Nhập' }))
  expect(await screen.findByRole('button', { name: 'Đặt lịch phỏng vấn trưởng bộ phận' })).toBeInTheDocument()
})

it('lets only the hiring manager decide after the HM interview', async () => {
  open('/applications/5')
  await screen.findByRole('heading', { name: /Candidate Five/ }, LOAD)
  expect(screen.queryByRole('button', { name: 'Duyệt và phân phòng ban' })).not.toBeInTheDocument()
})

it('asks the hiring manager for a team to approve', async () => {
  const user = open('/applications/5', 'HIRING_MANAGER')
  await user.click(await screen.findByRole('button', { name: 'Duyệt và phân phòng ban' }, LOAD))
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Duyệt và phân phòng ban' })).toBeDisabled()
})
