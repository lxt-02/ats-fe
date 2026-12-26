import { screen, within } from '@testing-library/react'
import { http } from 'msw'
import { expect, it } from 'vitest'
import { API, fail } from '@/mocks/identity'
import { sessionStore } from '@/lib/session'
import { open } from '@/test/open'
import { server } from '@/test/setup'
import { act } from 'react'

const LOAD = { timeout: 5000 }
const visit = (path: string) => {
  const user = open(path, 'CANDIDATE')
  act(() => sessionStore.clear())
  return user
}

it('registers a candidate with a strong password', async () => {
  const user = visit('/register')
  await user.type(await screen.findByLabelText(/^Họ và tên/, {}, LOAD), 'New Candidate')
  await user.type(screen.getByLabelText(/^Địa chỉ email/), 'new@example.com')
  await user.type(screen.getByLabelText(/^Mật khẩu/), 'password')
  await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
  expect(await screen.findByText('Thêm một chữ hoa')).toBeInTheDocument()
  await user.clear(screen.getByLabelText(/^Mật khẩu/))
  await user.type(screen.getByLabelText(/^Mật khẩu/), 'Correct-1')
  await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
  expect(await screen.findByRole('heading', { name: 'Đơn ứng tuyển của tôi' }, LOAD)).toBeInTheDocument()
  expect(await screen.findByText('Đang xem xét')).toBeInTheDocument()
})

it('explains a wrong password', async () => {
  const user = visit('/sign-in')
  await user.type(await screen.findByLabelText('Địa chỉ email', {}, LOAD), 'one@example.com')
  await user.type(screen.getByLabelText('Mật khẩu'), 'wrong')
  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không đúng.')
})

it('offers a new link while the email address is not confirmed', async () => {
  server.use(http.get(`${API}/me/applications`, () => fail(409, 'Please verify your email address.', { rule: 'APPLICATION_R9' })))
  const user = open('/my-applications', 'CANDIDATE')
  await user.click(await screen.findByRole('button', { name: 'Gửi lại link' }, LOAD))
  expect(await screen.findByText(/Đã gửi link mới/)).toBeInTheDocument()
})

it('changes the password with the link from the email', async () => {
  const user = visit('/reset-password?token=valid')
  await user.type(await screen.findByLabelText(/^Mật khẩu mới/, {}, LOAD), 'Correct-1')
  await user.type(screen.getByLabelText(/^Nhập lại mật khẩu/), 'Correct-2')
  await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
  expect(await screen.findByText('Hai mật khẩu không giống nhau')).toBeInTheDocument()
  await user.clear(screen.getByLabelText(/^Nhập lại mật khẩu/))
  await user.type(screen.getByLabelText(/^Nhập lại mật khẩu/), 'Correct-1')
  await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
  expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument()
})

it('confirms before personal data is removed', async () => {
  const user = visit('/personal-data/1')
  await user.click(await screen.findByRole('button', { name: 'Xóa dữ liệu của tôi' }, LOAD))
  expect(screen.getByRole('dialog')).toHaveTextContent('không hoàn tác được')
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa dữ liệu của tôi' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Yêu cầu đang được xử lý.')
})
