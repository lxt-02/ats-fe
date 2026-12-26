import { screen, waitFor } from '@testing-library/react'
import { http } from 'msw'
import { expect, it } from 'vitest'
import { API, fail, ok } from '@/mocks/identity'
import { applications } from '@/mocks/recruiting-data'
import { open } from '@/test/open'
import { server } from '@/test/setup'

const cv = () => new File(['%PDF-1.7'], 'cv.pdf', { type: 'application/pdf' })
const LOAD = { timeout: 5000 }

async function agree(user: ReturnType<typeof open>) {
  const consent = screen.getByLabelText(/^Tôi đã đọc thông báo quyền riêng tư/)
  await waitFor(() => expect(consent).toBeEnabled())
  await user.click(consent)
}

it('checks the form before sending it', async () => {
  const user = open('/careers/1/apply')
  await user.type(await screen.findByLabelText(/^Địa chỉ email/, undefined, LOAD), 'not-an-email')
  await user.click(screen.getByRole('button', { name: 'Nộp đơn' }))
  expect(await screen.findByText('Địa chỉ email không hợp lệ.')).toBeInTheDocument()
  expect(screen.getAllByText('Vui lòng nhập ô này.')).toHaveLength(2)
  expect(screen.getByText('Hãy đồng ý với thông báo quyền riêng tư để nộp đơn.')).toBeInTheDocument()
})

it('sends the application and shows its code', async () => {
  const user = open('/careers/1/apply?utm_source=linkedin')
  await user.type(await screen.findByLabelText(/^Họ và tên/, undefined, LOAD), 'New Applicant')
  await user.type(screen.getByLabelText(/^Địa chỉ email/), 'new@example.com')
  await user.upload(screen.getByLabelText(/CV/), cv())
  await agree(user)
  await user.click(screen.getByRole('button', { name: 'Nộp đơn' }))
  expect(await screen.findByText(/^APP-/)).toHaveTextContent(applications.at(-1)!.code)
})

it('shows a second application with the same email at the email field', async () => {
  const user = open('/careers/1/apply')
  await user.type(await screen.findByLabelText(/^Họ và tên/, undefined, LOAD), 'Candidate One')
  const email = screen.getByLabelText(/^Địa chỉ email/)
  await user.type(email, 'one@example.com')
  await user.upload(screen.getByLabelText(/CV/), cv())
  await agree(user)
  await user.click(screen.getByRole('button', { name: 'Nộp đơn' }))
  expect(await screen.findByText(/đã ứng tuyển vị trí này/)).toBeInTheDocument()
  expect(email).toBeInvalid()
})

it('asks again when the privacy notice changed while the form was open', async () => {
  const user = open('/careers/1/apply')
  await user.type(await screen.findByLabelText(/^Họ và tên/, undefined, LOAD), 'New Applicant')
  await user.type(screen.getByLabelText(/^Địa chỉ email/), 'new@example.com')
  await user.upload(screen.getByLabelText(/CV/), cv())
  await agree(user)
  server.use(
    http.get(`${API}/public/privacy-notice`, () => ok({ version: '2.0', content: 'New text' })),
    http.post(`${API}/public/jobs/:id/applications`, () => fail(409, 'The privacy notice has changed.', { rule: 'PRIVACY_R2' })),
  )
  await user.click(screen.getByRole('button', { name: 'Nộp đơn' }))
  expect(await screen.findByText('The privacy notice has changed.')).toBeInTheDocument()
  expect(screen.getByLabelText(/^Tôi đã đọc thông báo quyền riêng tư/)).not.toBeChecked()
  await user.click(screen.getByRole('button', { name: 'Đọc thông báo quyền riêng tư' }))
  expect(await screen.findByText('New text')).toBeInTheDocument()
})
