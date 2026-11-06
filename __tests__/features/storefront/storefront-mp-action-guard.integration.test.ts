/**
 * Storefront Mercado Pago action guard — Integration Tests (A5)
 *
 * "Pagar con Mercado Pago" and the return check are public and spend the
 * store's Mercado Pago token, so guardStorefrontMpActionService turns away:
 * - what BotID flags as a bot;
 * - an IP past its calls per hour, counted in public_rate_limits (real dev
 *   DB), each action on its own count.
 * Without an IP hash (no secret / no forwarded IP) only BotID applies.
 */

import { afterAll, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

let isBot = false
let ipHash: string | null = null

mock.module('botid/server', () => ({ checkBotId: async () => ({ isBot }) }))
mock.module('@/features/storefront/orders/utils/client-ip-hash', () => ({ getClientIpHash: async () => ipHash }))

import { hitPublicRateLimitData } from '@/features/global/data/hit-public-rate-limit.data'
import { GUEST_ORDER_ERROR_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import {
  MAX_MP_LINK_REQUESTS_PER_IP,
} from '@/features/storefront/orders/constants/order-limits.constants'
import { guardStorefrontMpActionService } from '@/features/storefront/orders/services/guard-storefront-mp-action.service'
import { prisma } from '@/lib/prisma'

const KEY = `guard-test-${Date.now()}`

async function cleanup() {
  await prisma.publicRateLimit.deleteMany({ where: { keyHash: { startsWith: 'guard-test-' } } })
}

beforeEach(async () => {
  isBot = false
  ipHash = null
  await cleanup()
})

afterAll(async () => {
  await cleanup()
})

describe('guardStorefrontMpActionService', () => {
  it('turns bots away before counting anything', async () => {
    isBot = true
    ipHash = KEY

    expect(await guardStorefrontMpActionService('storefront-mp-link')).toBe(GUEST_ORDER_ERROR_MESSAGES.BOT_DETECTED)
    expect(await prisma.publicRateLimit.count({ where: { keyHash: KEY } })).toBe(0)
  })

  it('lets a human through when there is no IP to count', async () => {
    expect(await guardStorefrontMpActionService('storefront-mp-link')).toBeNull()
  })

  it('allows the link up to its limit per IP, then refuses it', async () => {
    ipHash = KEY
    for (let i = 0; i < MAX_MP_LINK_REQUESTS_PER_IP; i++) {
      expect(await guardStorefrontMpActionService('storefront-mp-link')).toBeNull()
    }

    expect(await guardStorefrontMpActionService('storefront-mp-link')).toBe(GUEST_ORDER_ERROR_MESSAGES.TOO_MANY_MP_REQUESTS)
  })

  it('counts each action apart: a used-up link limit leaves the return check open', async () => {
    ipHash = KEY
    await prisma.publicRateLimit.create({
      data: {
        scope: 'storefront-mp-link',
        keyHash: KEY,
        windowStart: new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000),
        hits: MAX_MP_LINK_REQUESTS_PER_IP,
      },
    })

    expect(await guardStorefrontMpActionService('storefront-mp-link')).toBe(GUEST_ORDER_ERROR_MESSAGES.TOO_MANY_MP_REQUESTS)
    expect(await guardStorefrontMpActionService('storefront-mp-return')).toBeNull()
  })
})

describe('hitPublicRateLimitData', () => {
  it('counts calls made at once without losing any', async () => {
    const hits = await Promise.all(
      Array.from({ length: 5 }, () => hitPublicRateLimitData({ scope: 'test', keyHash: KEY, windowMs: 3_600_000 })),
    )

    expect([...hits].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5])
  })

  it('starts over in a new window and deletes windows older than a day', async () => {
    const now = new Date()
    const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 3_600_000)
    await hitPublicRateLimitData({ scope: 'test', keyHash: `${KEY}-old`, windowMs: 3_600_000 }, twoDaysAgo)

    const hits = await hitPublicRateLimitData({ scope: 'test', keyHash: KEY, windowMs: 3_600_000 }, now)

    expect(hits).toBe(1)
    expect(await prisma.publicRateLimit.count({ where: { keyHash: `${KEY}-old` } })).toBe(0)
  })
})
