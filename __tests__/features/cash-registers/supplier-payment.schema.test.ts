/**
 * Supplier payment schemas — Unit Tests (cash registers stage 16, spec §4.8)
 *
 * Assign, correct, pay and cancel, plus the three form schemas:
 * - the amount (assigned or paid): > 0, at most two decimals, at most
 *   `ORDER_MAX_TOTAL` (the limit itself passes, one cent more does not);
 * - the supplier is required (trimmed) and at most 120 characters;
 * - the note / reason: optional, at most 500; the cancel reason is required;
 * - ids are required, unknown keys are stripped when the action asks for it.
 */

import { describe, expect, it } from 'bun:test';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import {
  assignSupplierPaymentSchema,
  cancelSupplierPaymentFormSchema,
  cancelSupplierPaymentSchema,
  paySupplierPaymentFormSchema,
  paySupplierPaymentSchema,
  supplierPaymentFormSchema,
  updateSupplierPaymentSchema,
} from '@/features/cash-registers/schemas/supplier-payment.schema';
import { ORDER_MAX_TOTAL } from '@/features/sales/constants/pos-order';

import type { ObjectSchema } from 'yup';

async function errorsOf(schema: ObjectSchema<never>, input: Record<string, unknown>): Promise<string[] | null> {
  try {
    await schema.validate(input, { abortEarly: false });
    return null;
  } catch (error) {
    return (error as { errors?: string[] }).errors ?? [(error as Error).message];
  }
}

const assign = (overrides: Record<string, unknown> = {}) => ({
  registerId: 'register-1',
  supplierName: 'Arcor',
  assignedAmount: 90000,
  note: 'Entrega del lunes',
  contributeNow: true,
  ...overrides,
});

const update = (overrides: Record<string, unknown> = {}) => ({
  supplierPaymentId: 'payment-1',
  supplierName: 'Arcor',
  assignedAmount: 91000,
  note: '',
  ...overrides,
});

const pay = (overrides: Record<string, unknown> = {}) => ({ supplierPaymentId: 'payment-1', paidAmount: 92000, reason: '', ...overrides });

describe('assignSupplierPaymentSchema', () => {
  it('accepts a complete assignment and trims the supplier', async () => {
    const result = await assignSupplierPaymentSchema.validate(assign({ supplierName: '  Arcor  ' }));
    expect(result).toMatchObject({ registerId: 'register-1', supplierName: 'Arcor', assignedAmount: 90000, contributeNow: true });
  });

  it('the note is optional', async () => {
    const result = await assignSupplierPaymentSchema.validate(assign({ note: undefined }));
    expect(result.note).toBeUndefined();
  });

  it('contributeNow is required (true or false)', async () => {
    expect(await errorsOf(assignSupplierPaymentSchema as never, assign({ contributeNow: undefined }))).not.toBeNull();
    expect(await errorsOf(assignSupplierPaymentSchema as never, assign({ contributeNow: false }))).toBeNull();
  });

  it('the register id is required', async () => {
    expect(await errorsOf(assignSupplierPaymentSchema as never, assign({ registerId: '' }))).not.toBeNull();
    expect(await errorsOf(assignSupplierPaymentSchema as never, assign({ registerId: undefined }))).not.toBeNull();
  });

  it('the supplier is required: empty and spaces-only are rejected', async () => {
    expect(await errorsOf(assignSupplierPaymentSchema as never, assign({ supplierName: '' }))).not.toBeNull();
    expect(await errorsOf(assignSupplierPaymentSchema as never, assign({ supplierName: '   ' }))).not.toBeNull();
    expect(await errorsOf(assignSupplierPaymentSchema as never, assign({ supplierName: undefined }))).not.toBeNull();
  });

  it('the supplier has at most 120 characters (120 passes, 121 does not)', async () => {
    expect(await errorsOf(assignSupplierPaymentSchema as never, assign({ supplierName: 'a'.repeat(120) }))).toBeNull();
    expect(await errorsOf(assignSupplierPaymentSchema as never, assign({ supplierName: 'a'.repeat(121) }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG,
    ]);
  });

  it('the note has at most 500 characters', async () => {
    expect(await errorsOf(assignSupplierPaymentSchema as never, assign({ note: 'n'.repeat(500) }))).toBeNull();
    expect(await errorsOf(assignSupplierPaymentSchema as never, assign({ note: 'n'.repeat(501) }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG,
    ]);
  });
});

describe('the amount (assign, correct, pay): one hand-typed amount', () => {
  const cases: Array<[string, (amount: unknown) => Promise<string[] | null>]> = [
    ['assign', (amount) => errorsOf(assignSupplierPaymentSchema as never, assign({ assignedAmount: amount }))],
    ['update', (amount) => errorsOf(updateSupplierPaymentSchema as never, update({ assignedAmount: amount }))],
    ['pay', (amount) => errorsOf(paySupplierPaymentSchema as never, pay({ paidAmount: amount }))],
  ];

  for (const [name, check] of cases) {
    describe(name, () => {
      it('accepts a positive amount with up to two decimals', async () => {
        expect(await check(0.01)).toBeNull();
        expect(await check(1234.5)).toBeNull();
        expect(await check(1234.56)).toBeNull();
      });

      it('rejects zero and negatives with AMOUNT_INVALID', async () => {
        expect(await check(0)).toEqual([CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID]);
        expect(await check(-5)).toEqual([CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID]);
      });

      it('rejects more than two decimals', async () => {
        expect(await check(10.001)).toEqual([CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID]);
        expect(await check(0.005)).toEqual([CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID]);
      });

      it('tolerates float noise (0.1 + 0.2)', async () => {
        expect(await check(0.1 + 0.2)).toBeNull();
      });

      it('ORDER_MAX_TOTAL passes, one cent more does not', async () => {
        expect(await check(ORDER_MAX_TOTAL)).toBeNull();
        expect(await check(ORDER_MAX_TOTAL + 0.01)).toEqual([CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID]);
      });

      it('rejects a missing amount and NaN as required', async () => {
        expect(await check(undefined)).toEqual(['errors.required']);
        expect(await check(Number.NaN)).toEqual(['errors.required']);
      });
    });
  }
});

describe('updateSupplierPaymentSchema', () => {
  it('accepts a correction', async () => {
    const result = await updateSupplierPaymentSchema.validate(update());
    expect(result).toMatchObject({ supplierPaymentId: 'payment-1', supplierName: 'Arcor', assignedAmount: 91000 });
  });

  it('needs the payment id and the supplier', async () => {
    expect(await errorsOf(updateSupplierPaymentSchema as never, update({ supplierPaymentId: '' }))).not.toBeNull();
    expect(await errorsOf(updateSupplierPaymentSchema as never, update({ supplierName: ' ' }))).not.toBeNull();
  });

  it('has no register nor contribution: stripUnknown drops them', async () => {
    const result = await updateSupplierPaymentSchema.validate(update({ registerId: 'register-9', contributeNow: true }), { stripUnknown: true });
    expect(result).not.toHaveProperty('registerId');
    expect(result).not.toHaveProperty('contributeNow');
  });
});

describe('paySupplierPaymentSchema', () => {
  it('accepts an amount with no reason (the service writes the default)', async () => {
    const result = await paySupplierPaymentSchema.validate(pay({ reason: undefined }));
    expect(result.paidAmount).toBe(92000);
    expect(result.reason).toBeUndefined();
  });

  it('the reason has at most 500 characters', async () => {
    expect(await errorsOf(paySupplierPaymentSchema as never, pay({ reason: 'r'.repeat(500) }))).toBeNull();
    expect(await errorsOf(paySupplierPaymentSchema as never, pay({ reason: 'r'.repeat(501) }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG,
    ]);
  });

  it('needs the payment id', async () => {
    expect(await errorsOf(paySupplierPaymentSchema as never, pay({ supplierPaymentId: '' }))).not.toBeNull();
  });

  it('a text with "que" and "www" is kept whole', async () => {
    const reason = 'Pagado, que quede registrado en www.arcor.com';
    const result = await paySupplierPaymentSchema.validate(pay({ reason }));
    expect(result.reason).toBe(reason);
  });
});

describe('cancelSupplierPaymentSchema', () => {
  it('the reason is required: empty and spaces-only are rejected', async () => {
    expect(await errorsOf(cancelSupplierPaymentSchema as never, { supplierPaymentId: 'payment-1', reason: '' })).not.toBeNull();
    expect(await errorsOf(cancelSupplierPaymentSchema as never, { supplierPaymentId: 'payment-1', reason: '   ' })).not.toBeNull();
    expect(await errorsOf(cancelSupplierPaymentSchema as never, { supplierPaymentId: 'payment-1' })).not.toBeNull();
  });

  it('accepts a reason (trimmed) of up to 500 characters', async () => {
    const result = await cancelSupplierPaymentSchema.validate({ supplierPaymentId: 'payment-1', reason: '  Ya no se necesita ' });
    expect(result.reason).toBe('Ya no se necesita');
    expect(await errorsOf(cancelSupplierPaymentSchema as never, { supplierPaymentId: 'payment-1', reason: 'r'.repeat(501) })).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG,
    ]);
  });

  it('needs the payment id', async () => {
    expect(await errorsOf(cancelSupplierPaymentSchema as never, { reason: 'x' })).not.toBeNull();
  });
});

describe('the form schemas (the dialogs add the ids when they call the action)', () => {
  it('supplierPaymentFormSchema: defaults the note to "" and contributeNow to false', async () => {
    const result = await supplierPaymentFormSchema.validate({ supplierName: 'Arcor', assignedAmount: 100 });
    expect(result.note).toBe('');
    expect(result.contributeNow).toBe(false);
  });

  it('supplierPaymentFormSchema: same supplier and amount rules as the action schemas', async () => {
    expect(await errorsOf(supplierPaymentFormSchema as never, { supplierName: '', assignedAmount: 100 })).not.toBeNull();
    expect(await errorsOf(supplierPaymentFormSchema as never, { supplierName: 'Arcor', assignedAmount: 0 })).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID,
    ]);
    expect(await errorsOf(supplierPaymentFormSchema as never, { supplierName: 'Arcor', assignedAmount: 1.234 })).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID,
    ]);
  });

  it('paySupplierPaymentFormSchema: the reason defaults to "" and the amount is required', async () => {
    const result = await paySupplierPaymentFormSchema.validate({ paidAmount: 50 });
    expect(result.reason).toBe('');
    expect(await errorsOf(paySupplierPaymentFormSchema as never, { paidAmount: undefined })).toEqual(['errors.required']);
  });

  it('cancelSupplierPaymentFormSchema: the reason is required', async () => {
    expect(await errorsOf(cancelSupplierPaymentFormSchema as never, { reason: '' })).not.toBeNull();
    expect(await errorsOf(cancelSupplierPaymentFormSchema as never, { reason: 'Duplicado' })).toBeNull();
  });
});
