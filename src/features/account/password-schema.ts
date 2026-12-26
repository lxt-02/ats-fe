import { z } from 'zod'

/** NFR-SEC-02 */
export const PASSWORD_HINT = 'Ít nhất 8 ký tự, có chữ hoa, chữ số và ký tự đặc biệt'
export const password = z
  .string()
  .min(8, 'Ít nhất 8 ký tự')
  .regex(/\p{Lu}/u, 'Thêm một chữ hoa')
  .regex(/\d/, 'Thêm một chữ số')
  .regex(/[^\p{L}\p{N}]/u, 'Thêm một ký tự đặc biệt')
  .refine((value) => new TextEncoder().encode(value).length <= 72, 'Mật khẩu này quá dài')
export const email = z.string().trim().min(1, 'Vui lòng nhập ô này.').pipe(z.email('Địa chỉ email không hợp lệ.'))
