/**
 * randomUuid (bajo "clientReferenceId por HTTP",
 * agent-os/audits/sales-bajo-client-reference-uuid.md)
 *
 * crypto.randomUUID() only exists over HTTPS or on localhost. randomUuid falls
 * back to crypto.getRandomValues, so a POS or a storefront opened over HTTP on
 * the local network still gets a UUID the order schemas accept.
 */

import { afterEach, describe, expect, it } from 'bun:test'
import * as yup from 'yup'

import { randomUuid } from '@/features/global/utils/random-uuid'

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const original = crypto.randomUUID

/** Simulates a page that isn't secure: crypto.randomUUID is not there. */
function withoutRandomUuid() {
  Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true, writable: true })
}

afterEach(() => {
  Object.defineProperty(crypto, 'randomUUID', { value: original, configurable: true, writable: true })
})

describe('randomUuid', () => {
  it('uses crypto.randomUUID when the page has it', () => {
    Object.defineProperty(crypto, 'randomUUID', { value: () => '11111111-1111-4111-8111-111111111111', configurable: true, writable: true })
    expect(randomUuid()).toBe('11111111-1111-4111-8111-111111111111')
  })

  it('over HTTP, still returns a v4 UUID that yup accepts', async () => {
    withoutRandomUuid()
    const id = randomUuid()
    expect(id).toMatch(UUID_V4)
    expect(await yup.string().uuid().isValid(id)).toBe(true)
  })

  it('over HTTP, a thousand in a row are all different and all v4', () => {
    withoutRandomUuid()
    const ids = Array.from({ length: 1000 }, () => randomUuid())
    expect(new Set(ids).size).toBe(1000)
    expect(ids.every((id) => UUID_V4.test(id))).toBe(true)
  })
})
