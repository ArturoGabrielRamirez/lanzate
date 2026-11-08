/**
 * Checkout Schema Tests (Task Group 9)
 *
 * Tests for checkoutGuestOrderSchema covering:
 * 1. Schema rejects missing customerEmail
 * 2. Schema rejects missing customerName
 * 3. Schema accepts PICKUP without address fields
 * 4. Schema rejects DELIVERY without required address fields
 * 5. Schema rejects DIGITAL as fulfillmentType
 */

import { describe, expect, it } from 'vitest'
import { ValidationError } from 'yup'

import { checkoutGuestOrderSchema } from '@/features/storefront/orders/schemas/checkout-guest-order.schema'

// ── Fixtures ──────────────────────────────────────────────────────────────────

const VALID_PICKUP_ORDER = {
  storeId: 'store-1',
  branchId: 'branch-1',
  clientReferenceId: '550e8400-e29b-41d4-a716-446655440000',
  customerName: 'Juan Perez',
  customerEmail: 'juan@example.com',
  items: [{ variantId: 'var-1', productId: 'prod-1', quantity: 1 }],
  fulfillment: { type: 'PICKUP' as const },
  // Required since point 14: the chosen method's surcharge goes into the total
  paymentMethodId: 'bpm-1',
}

const VALID_DELIVERY_ADDRESS = {
  street: 'Av. Corrientes',
  number: '1234',
  city: 'Buenos Aires',
  province: 'Buenos Aires',
  postalCode: 'C1043',
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('checkoutGuestOrderSchema', () => {
  it('rejects missing customerEmail', async () => {
    const input = { ...VALID_PICKUP_ORDER, customerEmail: undefined }

    await expect(
      checkoutGuestOrderSchema.validate(input, { abortEarly: false })
    ).rejects.toThrow(ValidationError)

    try {
      await checkoutGuestOrderSchema.validate(input, { abortEarly: false })
    } catch (err) {
      const e = err as ValidationError
      expect(e.errors.some((msg) => msg.includes('customerEmail') || msg.includes('required'))).toBe(true)
    }
  })

  it('rejects missing customerName', async () => {
    const input = { ...VALID_PICKUP_ORDER, customerName: undefined }

    await expect(
      checkoutGuestOrderSchema.validate(input, { abortEarly: false })
    ).rejects.toThrow(ValidationError)

    try {
      await checkoutGuestOrderSchema.validate(input, { abortEarly: false })
    } catch (err) {
      const e = err as ValidationError
      expect(e.errors.some((msg) => msg.includes('customerName') || msg.includes('required'))).toBe(true)
    }
  })

  it('accepts PICKUP fulfillment without address fields', async () => {
    const result = await checkoutGuestOrderSchema.validate(VALID_PICKUP_ORDER, {
      abortEarly: false,
    })

    expect(result.fulfillment?.type).toBe('PICKUP')
    // Address is not required for PICKUP
  })

  it('rejects DELIVERY fulfillment when required address fields are missing', async () => {
    const input = {
      ...VALID_PICKUP_ORDER,
      fulfillment: {
        type: 'DELIVERY' as const,
        address: {
          // Missing street, city, province, postalCode
          number: '42',
        },
      },
    }

    await expect(
      checkoutGuestOrderSchema.validate(input, { abortEarly: false })
    ).rejects.toThrow(ValidationError)
  })

  it('accepts DELIVERY fulfillment when all required address fields are provided', async () => {
    const input = {
      ...VALID_PICKUP_ORDER,
      fulfillment: {
        type: 'DELIVERY' as const,
        address: VALID_DELIVERY_ADDRESS,
      },
    }

    const result = await checkoutGuestOrderSchema.validate(input, { abortEarly: false })
    expect(result.fulfillment?.type).toBe('DELIVERY')
  })

  it('rejects DIGITAL as a fulfillment type', async () => {
    const input = {
      ...VALID_PICKUP_ORDER,
      fulfillment: { type: 'DIGITAL' as unknown as 'PICKUP' | 'DELIVERY' },
    }

    await expect(
      checkoutGuestOrderSchema.validate(input, { abortEarly: false })
    ).rejects.toThrow(ValidationError)
  })
})
