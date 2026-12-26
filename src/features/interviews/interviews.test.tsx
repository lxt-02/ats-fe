import { cleanup, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { request } from '@/lib/api'
import { formatTime } from '@/lib/format'
import { open } from '@/test/open'
import type { Slot } from './api'

const LOAD = { timeout: 5000 }
const START = Date.now()
const publish = (hours: number[]) =>
  request<Slot[]>('/interview-slots', {
    method: 'POST',
    body: {
      jobId: 1,
      round: 'TECHNICAL',
      interviewerName: 'Sample Interviewer',
      interviewerEmail: 'interviewer@example.com',
      location: 'Room 1',
      slotMinutes: 60,
      startTimes: hours.map((hour) => new Date(START + hour * 3_600_000).toISOString()),
    },
  })

async function invite() {
  await request('/interview-invitations', { method: 'POST', body: { jobId: 1, round: 'TECHNICAL', applicationIds: [3] } })
  const [invitation] = await request<{ id: number }[]>('/interview-invitations', { query: { jobId: 1, round: 'TECHNICAL' } })
  return invitation.id
}

it('previews and publishes booking slots', async () => {
  const user = open('/interviews/slots?jobId=1')
  await user.type(await screen.findByLabelText(/^Tên người phỏng vấn/, {}, LOAD), 'Sample Interviewer')
  await user.type(screen.getByLabelText(/^Email người phỏng vấn/), 'interviewer@example.com')
  await user.type(screen.getByLabelText(/^Địa điểm/), 'Room 1')
  await user.click(screen.getByRole('button', { name: 'Xem trước khung giờ' }))
  // 09:00 to 17:00, 60 minutes and a break of 15
  await user.click(await screen.findByRole('button', { name: 'Đăng 6 khung giờ' }))
  expect(await screen.findByText('Đã đăng 6 khung giờ.')).toBeInTheDocument()
})

it('lets a candidate book, and move the interview once', async () => {
  open('/interviews')
  const [first, second] = await publish([48, 74])
  const id = await invite()
  cleanup()

  const user = open(`/interview-bookings/${id}`, 'RECRUITER', { keepData: true })
  const choose = async (slot: Slot) => {
    await user.click(await screen.findByRole('button', { name: `${formatTime(slot.startsAt)}–${formatTime(slot.endsAt)}` }, LOAD))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xác nhận' }))
  }
  await choose(first)
  expect(await screen.findByRole('heading', { name: 'Lịch phỏng vấn của bạn' })).toBeInTheDocument()
  await user.click(await screen.findByRole('button', { name: 'Chọn giờ khác' }))
  await choose(second)
  expect(await screen.findByText('Muốn đổi giờ, vui lòng liên hệ nhân viên tuyển dụng.')).toBeInTheDocument()
})

it('offers a time once when two interviewers are free', async () => {
  open('/interviews')
  await publish([48])
  await publish([48])
  const id = await invite()
  cleanup()
  open(`/interview-bookings/${id}`, 'RECRUITER', { keepData: true })
  expect(await screen.findAllByRole('button', { name: /^\d\d:\d\d–/ }, LOAD)).toHaveLength(1)
})

it('sends results of completed technical interviews only', async () => {
  const user = open('/interviews')
  expect(await screen.findByLabelText('Chọn Candidate Four, Kỹ thuật', {}, LOAD)).toBeDisabled()
  await user.click(screen.getByLabelText('Chọn Candidate Five, Kỹ thuật'))
  await user.click(screen.getByRole('button', { name: 'Gửi kết quả' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Gửi kết quả' }))
  expect(await screen.findByText('Đang gửi 1 email.')).toBeInTheDocument()
})

it('has no booking slots page for hiring managers', async () => {
  open('/interviews/slots', 'HIRING_MANAGER')
  expect(await screen.findByRole('heading', { name: /^Chào/ }, LOAD)).toBeInTheDocument()
})
