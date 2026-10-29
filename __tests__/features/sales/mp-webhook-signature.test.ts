/**
 * MercadoPago webhook signature, retry rules and scheduled-task auth — pure (block 1)
 *
 * - The signature is MercadoPago's manifest `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`
 *   (the old `request-date` one rejected every real notification, audit C2.1).
 * - Which failures ask MercadoPago to retry (audit C3).
 * - Scheduled routes accept Vercel Cron's `Bearer CRON_SECRET` and keep their
 *   own `x-internal-secret` (before, Vercel's GET + Bearer got 405/401).
 */

import { createHmac } from 'node:crypto'

import { Prisma } from '@prisma/client'
import { afterEach, describe, expect, it } from 'bun:test'

import { isAuthorizedCronRequest } from '@/features/global/utils/verify-cron-request'
import { getMpWebhookSignatureAgeSeconds, verifyMpWebhookSignature } from '@/features/sales/services/verify-mp-webhook-signature.service'
import { isTransientError } from '@/features/sales/utils/is-transient-error'

const SECRET = 'test-webhook-secret'

function sign(dataId: string, requestId: string, ts: string, secret = SECRET) {
  const v1 = createHmac('sha256', secret).update(`id:${dataId};request-id:${requestId};ts:${ts};`).digest('hex')
  return `ts=${ts},v1=${v1}`
}

describe('verifyMpWebhookSignature', () => {
  it("accepts MercadoPago's manifest with x-request-id", () => {
    const xSignature = sign('123456', 'req-1', '1704908010')
    expect(verifyMpWebhookSignature({ xSignature, xRequestId: 'req-1', dataId: '123456', secret: SECRET })).toBe(true)
  })

  it('accepts the parts in any order and with spaces', () => {
    const [ts, v1] = sign('123456', 'req-1', '1704908010').split(',')
    expect(verifyMpWebhookSignature({ xSignature: `${v1}, ${ts}`, xRequestId: 'req-1', dataId: '123456', secret: SECRET })).toBe(true)
  })

  it('rejects the old manifest, another secret, another request id or a tampered id', () => {
    const oldV1 = createHmac('sha256', SECRET).update('id:123456;request-date:1704908010;').digest('hex')
    expect(verifyMpWebhookSignature({ xSignature: `ts=1704908010,v1=${oldV1}`, xRequestId: 'req-1', dataId: '123456', secret: SECRET })).toBe(false)

    const xSignature = sign('123456', 'req-1', '1704908010')
    expect(verifyMpWebhookSignature({ xSignature, xRequestId: 'req-1', dataId: '123456', secret: 'other' })).toBe(false)
    expect(verifyMpWebhookSignature({ xSignature, xRequestId: 'req-2', dataId: '123456', secret: SECRET })).toBe(false)
    expect(verifyMpWebhookSignature({ xSignature, xRequestId: 'req-1', dataId: '999999', secret: SECRET })).toBe(false)
  })

  it('rejects missing pieces and malformed headers', () => {
    const xSignature = sign('123456', 'req-1', '1704908010')
    expect(verifyMpWebhookSignature({ xSignature, xRequestId: null, dataId: '123456', secret: SECRET })).toBe(false)
    expect(verifyMpWebhookSignature({ xSignature, xRequestId: 'req-1', dataId: null, secret: SECRET })).toBe(false)
    expect(verifyMpWebhookSignature({ xSignature: null, xRequestId: 'req-1', dataId: '123456', secret: SECRET })).toBe(false)
    expect(verifyMpWebhookSignature({ xSignature: 'garbage', xRequestId: 'req-1', dataId: '123456', secret: SECRET })).toBe(false)
    expect(verifyMpWebhookSignature({ xSignature: 'ts=1,v1=zz', xRequestId: 'req-1', dataId: '123456', secret: SECRET })).toBe(false)
    expect(verifyMpWebhookSignature({ xSignature, xRequestId: 'req-1', dataId: '123456', secret: '' })).toBe(false)
  })

  it('lower-cases alphanumeric ids, as MercadoPago signs them', () => {
    const xSignature = sign('abc123', 'req-1', '1704908010')
    expect(verifyMpWebhookSignature({ xSignature, xRequestId: 'req-1', dataId: 'ABC123', secret: SECRET })).toBe(true)
  })

  it('reports the signature age in seconds, for logs (ms or s timestamps)', () => {
    const now = 1_704_908_100_000
    expect(getMpWebhookSignatureAgeSeconds('ts=1704908010,v1=x', now)).toBe(90)
    expect(getMpWebhookSignatureAgeSeconds('ts=1704908010000,v1=x', now)).toBe(90)
    expect(getMpWebhookSignatureAgeSeconds('v1=x', now)).toBeNull()
  })
})

describe('isTransientError', () => {
  it('MercadoPago 5xx and 429 are worth a retry; 4xx are not', () => {
    expect(isTransientError({ status: 503, message: 'unavailable' })).toBe(true)
    expect(isTransientError({ status: 429 })).toBe(true)
    expect(isTransientError({ status: 404, message: 'Payment not found' })).toBe(false)
    expect(isTransientError({ statusCode: 401 })).toBe(false)
    // The SDK throws the API's error body; without a status it is an answer, not an outage
    expect(isTransientError({ error: 'resource not found', message: 'Si quieres conocer los recursos…' })).toBe(false)
  })

  it('network failures and an unreachable database are transient', () => {
    expect(isTransientError(new TypeError('fetch failed'))).toBe(true)
    expect(isTransientError(new Error('connect ETIMEDOUT 1.2.3.4:443'))).toBe(true)
    const dbDown = new Prisma.PrismaClientKnownRequestError("Can't reach database server", { code: 'P1001', clientVersion: 'x' })
    expect(isTransientError(dbDown)).toBe(true)
  })

  it('data errors are not', () => {
    const unique = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', { code: 'P2002', clientVersion: 'x' })
    expect(isTransientError(unique)).toBe(false)
    expect(isTransientError(new Prisma.PrismaClientValidationError('bad', { clientVersion: 'x' }))).toBe(false)
  })
})

describe('isAuthorizedCronRequest', () => {
  const original = process.env.CRON_SECRET
  afterEach(() => {
    if (original === undefined) delete process.env.CRON_SECRET
    else process.env.CRON_SECRET = original
  })

  const request = (headers: Record<string, string>) => new Request('http://localhost/api/x', { headers })

  it("accepts Vercel Cron's Bearer CRON_SECRET", () => {
    process.env.CRON_SECRET = 'cron-secret'
    expect(isAuthorizedCronRequest(request({ authorization: 'Bearer cron-secret' }), undefined)).toBe(true)
    expect(isAuthorizedCronRequest(request({ authorization: 'Bearer wrong' }), undefined)).toBe(false)
  })

  it("keeps accepting the route's own x-internal-secret", () => {
    delete process.env.CRON_SECRET
    expect(isAuthorizedCronRequest(request({ 'x-internal-secret': 'legacy' }), 'legacy')).toBe(true)
    expect(isAuthorizedCronRequest(request({ 'x-internal-secret': 'nope' }), 'legacy')).toBe(false)
  })

  it('rejects everything when no secret is configured', () => {
    delete process.env.CRON_SECRET
    expect(isAuthorizedCronRequest(request({ authorization: 'Bearer ' }), undefined)).toBe(false)
    expect(isAuthorizedCronRequest(request({}), undefined)).toBe(false)
  })
})
