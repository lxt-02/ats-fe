import { expect, it } from 'vitest'
import { localize, translate } from './backend-messages'

it.each([
  ['Invalid email or password', 'Email hoặc mật khẩu không đúng.'],
  ['Cannot move the candidate from NEW to HIRED.', 'Không chuyển được ứng viên từ “Mới” sang “Đã tuyển”.'],
  ['Cannot publish a job in status CLOSED.', 'Không đăng được tin tuyển dụng đang ở trạng thái “Đã đóng”.'],
  ['Password must contain an uppercase letter, a number.', 'Mật khẩu cần có một chữ hoa, một chữ số.'],
  ['Job not found: 12', 'Không tìm thấy tin tuyển dụng.'],
  ['Note must not exceed 2,000 characters', 'Ghi chú tối đa 2.000 ký tự.'],
  ['An has been in CV Reviewing for 25 business hours. Due: 25/12/2026 10:00. (Tester)', 'An đã ở bước Sàng lọc CV 25 giờ làm việc. Hạn: 25/12/2026 10:00. (Tester)'],
  ['Technical Interview → Technical Pass', 'Phỏng vấn kỹ thuật → Đạt kỹ thuật'],
  ['Something the backend says since yesterday', 'Something the backend says since yesterday'],
])('%s', (english, vietnamese) => expect(translate(english)).toBe(vietnamese))

it('leaves texts of people alone', () => {
  const job = { title: 'Offer approved', name: 'New', items: [{ reason: 'A reason is required.', description: 'Hired' }] }
  expect(localize(job)).toEqual({ title: 'Offer approved', name: 'New', items: [{ reason: 'Hãy nhập lý do.', description: 'Hired' }] })
})

it('translates the default names of stages and the titles of notifications', () => {
  expect(localize({ status: 'NEW', name: 'New', color: '#fff' })).toMatchObject({ name: 'Mới' })
  expect(localize({ status: 'NEW', name: 'Inbox', color: '#fff' })).toMatchObject({ name: 'Inbox' })
  expect(localize({ title: 'Offer approved', message: null })).toEqual({ title: 'Thư mời đã được duyệt', message: null })
})
