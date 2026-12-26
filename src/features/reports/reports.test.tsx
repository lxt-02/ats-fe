import { screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { open } from '@/test/open'

const LOAD = { timeout: 5000 }

it('shows the funnel and the sources with their numbers', async () => {
  open('/reports')
  const funnel = within((await screen.findByRole('heading', { name: 'Số đơn đã tới từng bước' }, LOAD)).closest('section')!)
  expect(funnel.getByText('Sàng lọc CV').closest('li')).toHaveTextContent('6 · 85,7%')
  expect(await screen.findByRole('row', { name: /^LinkedIn 2/ })).toBeInTheDocument()
})

it('lists applications that are late or due soon', async () => {
  open('/overdue')
  expect(await screen.findByText('Trễ 8 giờ 20 phút', {}, LOAD)).toBeInTheDocument()
  expect(screen.getByText('Còn 1 giờ 30 phút')).toBeInTheDocument()
})

it('adds a cost and shows it in the list', async () => {
  const user = open('/reports/costs')
  await user.click(await screen.findByRole('button', { name: 'Thêm chi phí' }, LOAD))
  const dialog = within(screen.getByRole('dialog'))
  // A recruiter can only enter costs of a job.
  await user.type(dialog.getByLabelText(/^Số tiền/), '1200000')
  expect(dialog.getByRole('button', { name: 'Lưu' })).toBeDisabled()
  await user.click(dialog.getByRole('combobox', { name: /^Tin tuyển dụng/ }))
  await user.click((await screen.findAllByRole('option'))[0])
  await user.click(dialog.getByRole('button', { name: 'Lưu' }))
  expect(await screen.findByText('Đã lưu chi phí.')).toBeInTheDocument()
  expect(await screen.findByText(/^1\.200\.000/)).toBeInTheDocument()
})
