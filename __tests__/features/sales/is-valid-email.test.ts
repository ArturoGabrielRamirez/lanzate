/** isValidEmail: the POS asks for the buyer's email with digital products (fase 6). */
import { describe, expect, it } from 'bun:test'

import { isValidEmail } from '@/features/sales/utils/is-valid-email'

describe('isValidEmail', () => {
  it('takes a plausible email, with spaces around', () => {
    expect(isValidEmail('ana@libros.com')).toBe(true)
    expect(isValidEmail('  ana@libros.com.ar ')).toBe(true)
  })

  it('rejects empty and malformed ones', () => {
    expect(isValidEmail('')).toBe(false)
    expect(isValidEmail('ana')).toBe(false)
    expect(isValidEmail('ana@libros')).toBe(false)
    expect(isValidEmail('ana @libros.com')).toBe(false)
  })
})
