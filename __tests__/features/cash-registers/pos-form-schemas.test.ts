/**
 * POS form schemas — Unit Tests (cash registers stage 10, spec §4.5, §4.7)
 *
 * - `cashMovementFormSchema` (the POS movement dialog): the same two rules as
 *   the action's `createCashMovementSchema` — category of the type, never
 *   `CLOSING_WITHDRAWAL`, supplier for the two supplier categories — reported
 *   on the field that is wrong (`category` / `supplierName`).
 * - `closeCashShiftFormSchema` (the close dialog): the count is required,
 *   an empty declared amount and an empty withdrawal pass, and the withdrawal
 *   can't go above the count.
 */

import { describe, expect, it } from 'bun:test';
import { ValidationError } from 'yup';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { cashMovementFormSchema } from '@/features/cash-registers/schemas/cash-movement.schema';
import { closeCashShiftFormSchema } from '@/features/cash-registers/schemas/close-cash-shift.schema';

/** Every error of a validation, by field path; empty when it passes. */
async function errorsOf(schema: { validate: (value: unknown, options: { abortEarly: false }) => Promise<unknown> }, value: unknown) {
  try {
    await schema.validate(value, { abortEarly: false });
    return {};
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error;
    return Object.fromEntries(error.inner.map((inner) => [inner.path ?? '', inner.message]));
  }
}

function movement(overrides: Record<string, unknown> = {}) {
  return { type: 'EXPENSE', category: 'STORE_EXPENSE', amount: 100, reason: 'Bolsas', supplierName: '', ...overrides };
}

describe('cashMovementFormSchema', () => {
  it('a valid expense and a valid income pass', async () => {
    expect(await errorsOf(cashMovementFormSchema, movement())).toEqual({});
    expect(await errorsOf(cashMovementFormSchema, movement({ type: 'INCOME', category: 'CHANGE_FUND' }))).toEqual({});
  });

  it('INCOME with an expense category: MOVEMENT_CATEGORY_INVALID on category', async () => {
    expect(await errorsOf(cashMovementFormSchema, movement({ type: 'INCOME', category: 'STORE_EXPENSE' }))).toEqual({
      category: CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_CATEGORY_INVALID,
    });
  });

  it('EXPENSE with an income category: MOVEMENT_CATEGORY_INVALID on category', async () => {
    expect(await errorsOf(cashMovementFormSchema, movement({ category: 'CHANGE_FUND' }))).toEqual({
      category: CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_CATEGORY_INVALID,
    });
  });

  it('CLOSING_WITHDRAWAL is never recordable from the dialog', async () => {
    expect(await errorsOf(cashMovementFormSchema, movement({ category: 'CLOSING_WITHDRAWAL' }))).toEqual({
      category: CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_CATEGORY_INVALID,
    });
  });

  it('SUPPLIER_PAYMENT and SUPPLIER_REFUND without a supplier (or only spaces): SUPPLIER_NAME_REQUIRED on supplierName', async () => {
    for (const [type, category] of [['EXPENSE', 'SUPPLIER_PAYMENT'], ['INCOME', 'SUPPLIER_REFUND']]) {
      for (const supplierName of ['', '   ', undefined]) {
        expect(await errorsOf(cashMovementFormSchema, movement({ type, category, supplierName }))).toEqual({
          supplierName: CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_NAME_REQUIRED,
        });
      }
      expect(await errorsOf(cashMovementFormSchema, movement({ type, category, supplierName: 'Distribuidora Sur' }))).toEqual({});
    }
  });

  it('another category without a supplier passes', async () => {
    expect(await errorsOf(cashMovementFormSchema, movement({ category: 'OTHER_EXPENSE', supplierName: '' }))).toEqual({});
  });

  it('amount: required, above 0 and at most two decimals; reason required', async () => {
    expect(await errorsOf(cashMovementFormSchema, movement({ amount: null, reason: '  ' }))).toMatchObject({
      amount: 'errors.required',
      reason: 'errors.required',
    });
    expect(await errorsOf(cashMovementFormSchema, movement({ amount: 0 }))).toEqual({ amount: CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID });
    expect(await errorsOf(cashMovementFormSchema, movement({ amount: 10.123 }))).toEqual({ amount: CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID });
  });
});

describe('closeCashShiftFormSchema', () => {
  function close(overrides: Record<string, unknown> = {}) {
    return { countedCash: 1000, declared: [], differenceReason: '', withdrawal: 0, ...overrides };
  }

  it('a count with nothing else passes; an empty declared amount and an empty withdrawal pass', async () => {
    expect(await errorsOf(closeCashShiftFormSchema, close())).toEqual({});
    expect(await errorsOf(closeCashShiftFormSchema, close({ declared: [{ amount: null }], withdrawal: null }))).toEqual({});
  });

  it('the count is required', async () => {
    expect(await errorsOf(closeCashShiftFormSchema, close({ countedCash: null }))).toEqual({ countedCash: 'errors.required' });
  });

  it('a withdrawal above the count: WITHDRAWAL_EXCEEDS_COUNT; equal to the count passes', async () => {
    expect(await errorsOf(closeCashShiftFormSchema, close({ withdrawal: 1000.01 }))).toEqual({
      withdrawal: CASH_REGISTERS_ERROR_MESSAGES.WITHDRAWAL_EXCEEDS_COUNT,
    });
    expect(await errorsOf(closeCashShiftFormSchema, close({ withdrawal: 1000 }))).toEqual({});
  });

  it('a negative declared amount is invalid', async () => {
    expect(await errorsOf(closeCashShiftFormSchema, close({ declared: [{ amount: -1 }] }))).toEqual({
      'declared[0].amount': CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID,
    });
  });
});
