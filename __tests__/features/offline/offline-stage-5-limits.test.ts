/**
 * Stage 5 limits (spec 4.7 and 4.8)
 *
 * The numbers the spec promises: the sign-out request gives up after 5 s, the access revalidation after 15 s and
 * counting the queue after 3 s (so a blocked IndexedDB never traps the person). A change to one of them has to be a
 * decision, not an accident.
 */

import { describe, expect, it } from 'bun:test'

import {
  LOGOUT_REQUEST_TIMEOUT_MS,
  QUEUE_COUNT_TIMEOUT_MS,
  REVALIDATE_REQUEST_TIMEOUT_MS,
} from '@/features/offline/constants/offline.constants'

describe('stage 5 limits', () => {
  it('the sign-out request waits 5 s', () => {
    expect(LOGOUT_REQUEST_TIMEOUT_MS).toBe(5_000)
  })

  it('the access revalidation request waits 15 s', () => {
    expect(REVALIDATE_REQUEST_TIMEOUT_MS).toBe(15_000)
  })

  it('counting the queue waits 3 s', () => {
    expect(QUEUE_COUNT_TIMEOUT_MS).toBe(3_000)
  })

  it('the revalidation limit is longer than the sign-out limit (a sign-out must not wait longer than a background check)', () => {
    expect(REVALIDATE_REQUEST_TIMEOUT_MS).toBeGreaterThan(LOGOUT_REQUEST_TIMEOUT_MS)
  })
})
