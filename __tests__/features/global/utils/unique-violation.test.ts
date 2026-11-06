/**
 * Unique Violation helpers (M31)
 *
 * With Prisma 7 + @prisma/adapter-pg a P2002 carries no `meta.target`: the
 * columns come in `meta.driverAdapterError.cause.constraint.fields`, with the
 * database names. These tests build the error exactly as the adapter does
 * (shape captured from a real collision on orders(store_id, sale_number)) and
 * check the old `meta.target` shape still works as a fallback.
 */

import { Prisma } from '@prisma/client'
import { describe, expect, it } from 'bun:test'

import { isUniqueViolationOn, uniqueViolationFields } from '@/features/global/utils/unique-violation'

function adapterP2002(fields: string[]) {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: '7.2.0',
    meta: {
      modelName: 'Order',
      driverAdapterError: {
        name: 'DriverAdapterError',
        cause: { originalCode: '23505', kind: 'UniqueConstraintViolation', constraint: { fields } },
      },
    },
  })
}

function targetP2002(target: string[]) {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: '5.0.0',
    meta: { target },
  })
}

describe('uniqueViolationFields', () => {
  it('reads the columns the adapter reports', () => {
    expect(uniqueViolationFields(adapterP2002(['store_id', 'sale_number']))).toEqual(['store_id', 'sale_number'])
  })

  it('falls back to meta.target', () => {
    expect(uniqueViolationFields(targetP2002(['email']))).toEqual(['email'])
  })

  it('returns null for anything that is not a P2002 with columns', () => {
    expect(uniqueViolationFields(new Error('boom'))).toBeNull()
    expect(uniqueViolationFields(new Prisma.PrismaClientKnownRequestError('x', { code: 'P2025', clientVersion: '7.2.0' }))).toBeNull()
    expect(uniqueViolationFields(new Prisma.PrismaClientKnownRequestError('x', { code: 'P2002', clientVersion: '7.2.0' }))).toBeNull()
  })
})

describe('isUniqueViolationOn', () => {
  it('matches Prisma field names against database column names', () => {
    expect(isUniqueViolationOn(adapterP2002(['store_id', 'channel', 'client_reference_id']), ['storeId', 'channel', 'clientReferenceId'])).toBe(true)
    expect(isUniqueViolationOn(adapterP2002(['mp_payment_id']), ['mpPaymentId'])).toBe(true)
    expect(isUniqueViolationOn(targetP2002(['orderId']), ['orderId'])).toBe(true)
  })

  it('needs exactly the same columns', () => {
    expect(isUniqueViolationOn(adapterP2002(['store_id', 'sale_number']), ['storeId'])).toBe(false)
    expect(isUniqueViolationOn(adapterP2002(['store_id']), ['storeId', 'saleNumber'])).toBe(false)
    expect(isUniqueViolationOn(adapterP2002(['store_id', 'sale_number']), ['mpPaymentId'])).toBe(false)
  })
})
