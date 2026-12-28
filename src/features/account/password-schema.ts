import { z } from 'zod'

/** NFR-SEC-02 */
export const PASSWORD_HINT = 'At least 8 characters, with an uppercase letter, a number and a special character'
export const password = z
  .string()
  .min(8, 'At least 8 characters')
  .regex(/\p{Lu}/u, 'Add an uppercase letter')
  .regex(/\d/, 'Add a number')
  .regex(/[^\p{L}\p{N}]/u, 'Add a special character')
  .refine((value) => new TextEncoder().encode(value).length <= 72, 'This password is too long')
export const email = z.string().trim().min(1, 'This field is required.').pipe(z.email('Please enter a valid email address.'))
