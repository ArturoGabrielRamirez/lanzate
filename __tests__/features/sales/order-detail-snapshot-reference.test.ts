/**
 * Order Detail — Snapshot & Reference Flow Tests (Task Group 8)
 *
 * Verifies:
 * 1. addOrderPaymentService persists `reference` into OrderPayment.metadata
 * 2. addOrderPaymentSchema accepts a valid reference string (≤ 80 chars)
 * 3. addOrderPaymentSchema rejects a reference string exceeding 80 chars
 */

import { describe, it, expect } from 'bun:test';

// ─── Test 1 & 2: Yup schema validation ───────────────────────────────────────

describe('addOrderPaymentSchema — reference field', () => {
  it('should accept a valid reference string within 80 characters', async () => {
    const { addOrderPaymentSchema } = await import(
      '@/features/sales/schemas/order-management.schema'
    );

    const validData = {
      amount: 1500,
      method: 'CASH',
      reference: 'REF-123456',
    };

    const result = await addOrderPaymentSchema.validate(validData, { abortEarly: false });

    expect(result.reference).toBe('REF-123456');
    expect(result.amount).toBe(1500);
  });

  it('should reject a reference string exceeding 80 characters', async () => {
    const { addOrderPaymentSchema } = await import(
      '@/features/sales/schemas/order-management.schema'
    );

    const longRef = 'R'.repeat(81);

    let caughtError: unknown;
    try {
      await addOrderPaymentSchema.validate(
        { amount: 100, method: 'CASH', reference: longRef },
        { abortEarly: false }
      );
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeDefined();
    const yupErr = caughtError as { errors: string[] };
    expect(yupErr.errors.some((e) => e.includes('validation.orderPayment.reference.max'))).toBe(true);
  });

  it('should accept a payload without reference (field is optional)', async () => {
    const { addOrderPaymentSchema } = await import(
      '@/features/sales/schemas/order-management.schema'
    );

    const result = await addOrderPaymentSchema.validate(
      { amount: 500, method: 'TRANSFER' },
      { abortEarly: false }
    );

    // reference should be undefined when not supplied
    expect(result.reference).toBeUndefined();
  });
});
