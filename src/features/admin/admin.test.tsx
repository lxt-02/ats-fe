import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { API } from '@/mocks/identity'
import { open } from '@/test/open'
import { server } from '@/test/setup'

const LOAD = { timeout: 5000 }
const dialog = () => within(screen.getByRole('dialog'))

it('is closed to recruiters', async () => {
  open('/admin/users', 'RECRUITER')
  expect(await screen.findByRole('heading', { name: /^Chào/ }, LOAD)).toBeInTheDocument()
})

it('sends only the role when only the role changed', async () => {
  const writes: string[] = []
  server.events.on('request:start', ({ request }) => {
    if (request.method !== 'GET' && request.url.includes('/users/')) writes.push(`${request.method} ${new URL(request.url).pathname}`)
  })
  const user = open('/admin/users', 'ADMIN')
  await user.click(await screen.findByRole('button', { name: 'Sửa Second Manager' }, LOAD))
  await user.click(dialog().getByLabelText(/^Vai trò/))
  await user.click(await screen.findByRole('option', { name: 'Nhân viên tuyển dụng' }))
  await user.click(dialog().getByRole('button', { name: 'Lưu' }))
  expect(await screen.findByText('Đã lưu người dùng.')).toBeInTheDocument()
  expect(writes).toEqual(['PATCH /api/v1/users/4/role'])
  server.events.removeAllListeners()
})

it('does not let admins lock themselves out', async () => {
  const user = open('/admin/users', 'ADMIN')
  await user.click(await screen.findByRole('button', { name: 'Sửa Demo Admin' }, LOAD))
  expect(dialog().getByLabelText(/^Vai trò/)).toBeDisabled()
  expect(dialog().getByLabelText(/^Trạng thái/)).toBeDisabled()
})

it('saves time limits with holidays by date', async () => {
  let saved: unknown
  server.use(
    http.put(`${API}/stage-time-limits`, async ({ request }) => {
      saved = await request.json()
      return HttpResponse.json({ result: 'OK', code: 200, data: saved })
    }),
  )
  const user = open('/admin/stage-limits', 'ADMIN')
  await user.click(await screen.findByRole('button', { name: 'Bỏ New Year' }, LOAD))
  await user.click(screen.getByRole('checkbox', { name: 'Thứ Bảy' }))
  await user.click(screen.getByRole('button', { name: 'Lưu' }))
  expect(await screen.findByText('Đã lưu thời hạn từng bước.')).toBeInTheDocument()
  expect(saved).toMatchObject({ holidays: {}, workingDays: expect.arrayContaining(['SATURDAY']), workingHours: [{ start: '08:30', end: '12:00' }, { start: '13:00', end: '17:30' }] })
})

it('sets up a sign-in provider and shows what the backend refuses at its field', async () => {
  const user = open('/admin/sso', 'ADMIN')
  const google = within((await screen.findByRole('heading', { name: 'Google Workspace' }, LOAD)).closest('section')!)
  await user.type(google.getByLabelText(/^Mã ứng dụng/), 'client')
  await user.type(google.getByLabelText(/^Tên biến chứa mã bí mật/), 'my-secret')
  await user.click(google.getByRole('button', { name: 'Cấu hình' }))
  expect(await google.findByText(/không nhập chính secret/)).toBeInTheDocument()
  expect(google.getByLabelText(/^Tên biến chứa mã bí mật/)).toBeInvalid()
  await user.clear(google.getByLabelText(/^Tên biến chứa mã bí mật/))
  await user.type(google.getByLabelText(/^Tên biến chứa mã bí mật/), 'ATS_SSO_GOOGLE_SECRET')
  await user.click(google.getByRole('button', { name: 'Cấu hình' }))
  await screen.findByRole('button', { name: 'Tắt' })
  await user.click(screen.getByRole('button', { name: 'Tắt' }))
  expect(await screen.findByRole('button', { name: 'Bật' })).toBeInTheDocument()
})

it('filters the audit log', async () => {
  const user = open('/admin/audit-log', 'ADMIN')
  expect(await screen.findByText('7 → 5', { exact: false }, LOAD)).toBeInTheDocument()
  await user.click(screen.getByRole('combobox', { name: 'Đối tượng' }))
  await user.click(await screen.findByRole('option', { name: 'Tin tuyển dụng' }))
  await waitFor(() => expect(screen.queryByText('7 → 5', { exact: false })).not.toBeInTheDocument())
  expect(screen.getByText('Sample Job', { exact: false })).toBeInTheDocument()
})

it('previews an email template without saving it', async () => {
  const user = open('/admin/email-templates?type=REJECTION', 'ADMIN')
  await user.click(await screen.findByRole('button', { name: 'Xem trước' }, LOAD))
  expect(await screen.findByRole('dialog', { name: 'Your application for Sample Job' })).toBeInTheDocument()
  expect(screen.getByTitle('Email')).toHaveAttribute('sandbox', '')
})

it('processes failed events again', async () => {
  const user = open('/admin/failed-events', 'ADMIN')
  await user.click(await screen.findByLabelText('Chọn tất cả', {}, LOAD))
  await user.click(screen.getByRole('button', { name: 'Xử lý lại' }))
  expect(await screen.findByText('Không có sự kiện lỗi.')).toBeInTheDocument()
})

it('needs a reason to refuse a data request', async () => {
  const user = open('/admin/privacy', 'ADMIN')
  await user.click(await screen.findByRole('button', { name: 'Từ chối' }, LOAD))
  expect(dialog().getByRole('button', { name: 'Từ chối' })).toBeDisabled()
  await user.type(dialog().getByLabelText(/^Lý do/), 'The person could not be identified')
  await user.click(dialog().getByRole('button', { name: 'Từ chối' }))
  expect(await screen.findByText('Không có yêu cầu nào đang mở.')).toBeInTheDocument()
})
