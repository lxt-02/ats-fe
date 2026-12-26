import { expect, it } from 'vitest'
import { fieldLabel } from './labels'

it('names an audit field however the backend spells it', () => {
  expect(fieldLabel('sentAt')).toBe('Gửi lúc')
  expect(fieldLabel('sent_at')).toBe('Gửi lúc')
  expect(fieldLabel('application_id')).toBe('Đơn ứng tuyển')
  expect(fieldLabel('issuerUri')).toBe('Issuer uri')
})
