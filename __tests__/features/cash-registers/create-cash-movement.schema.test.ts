/**
 * createCashMovementSchema — Unit Tests (spec §4.7 "Registrar")
 *
 * "Categorías por tipo" (tasks.md etapa 4): `category` must belong to
 * `CASH_MOVEMENT_CATEGORIES_BY_TYPE[type]`, and `CLOSING_WITHDRAWAL` is
 * rejected for either type — only a close writes it
 * (`closeCashShiftService`), never through this schema, even though the
 * constant lists it under `EXPENSE` for other, informational uses. Also
 * covers the `supplierName` requirement for `SUPPLIER_PAYMENT`/`SUPPLIER_REFUND`.
 */

import { CashMovementCategory, CashMovementType } from '@prisma/client';
import { describe, expect, it } from 'bun:test';

import { CASH_MOVEMENT_CATEGORIES_BY_TYPE } from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { createCashMovementSchema } from '@/features/cash-registers/schemas/cash-movement.schema';

function baseInput(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    shiftId: 'shift-1',
    type: CashMovementType.EXPENSE,
    category: CashMovementCategory.STORE_EXPENSE,
    amount: 100,
    reason: 'Compra de insumos',
    ...overrides,
  };
}

async function errorMessageOf(input: Record<string, unknown>): Promise<string | null> {
  try {
    await createCashMovementSchema.validate(input, { abortEarly: false });
    return null;
  } catch (error) {
    return (error as { errors?: string[] }).errors?.[0] ?? (error as Error).message;
  }
}

describe('categorías por tipo (CASH_MOVEMENT_CATEGORIES_BY_TYPE, sin CLOSING_WITHDRAWAL)', () => {
  const expenseCategories = CASH_MOVEMENT_CATEGORIES_BY_TYPE.EXPENSE.filter((category) => category !== CashMovementCategory.CLOSING_WITHDRAWAL);
  const incomeCategories = CASH_MOVEMENT_CATEGORIES_BY_TYPE.INCOME;

  it.each(expenseCategories.map((category) => [category]))('acepta %s con type EXPENSE', async (category) => {
    const supplierName = category === 'SUPPLIER_PAYMENT' ? 'Proveedor Test' : undefined;
    const result = await createCashMovementSchema.validate(baseInput({ type: CashMovementType.EXPENSE, category, supplierName }));
    expect(result.category).toBe(category);
  });

  it.each(incomeCategories.map((category) => [category]))('acepta %s con type INCOME', async (category) => {
    const supplierName = category === 'SUPPLIER_REFUND' ? 'Proveedor Test' : undefined;
    const result = await createCashMovementSchema.validate(baseInput({ type: CashMovementType.INCOME, category, supplierName }));
    expect(result.category).toBe(category);
  });

  it('rechaza una categoría de EXPENSE combinada con type INCOME', async () => {
    const message = await errorMessageOf(baseInput({ type: CashMovementType.INCOME, category: CashMovementCategory.STORE_EXPENSE }));
    expect(message).toBe(CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_CATEGORY_INVALID);
  });

  it('rechaza una categoría de INCOME combinada con type EXPENSE', async () => {
    const message = await errorMessageOf(baseInput({ type: CashMovementType.EXPENSE, category: CashMovementCategory.OWNER_CONTRIBUTION }));
    expect(message).toBe(CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_CATEGORY_INVALID);
  });

  it('rechaza CLOSING_WITHDRAWAL con type EXPENSE (solo la escribe el cierre)', async () => {
    const message = await errorMessageOf(baseInput({ type: CashMovementType.EXPENSE, category: CashMovementCategory.CLOSING_WITHDRAWAL }));
    expect(message).toBe(CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_CATEGORY_INVALID);
  });
});

describe('supplierName requerido (SUPPLIER_PAYMENT, SUPPLIER_REFUND)', () => {
  it('rechaza SUPPLIER_PAYMENT sin supplierName', async () => {
    const message = await errorMessageOf(baseInput({ category: CashMovementCategory.SUPPLIER_PAYMENT }));
    expect(message).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_NAME_REQUIRED);
  });

  it('rechaza SUPPLIER_REFUND sin supplierName', async () => {
    const message = await errorMessageOf(baseInput({ type: CashMovementType.INCOME, category: CashMovementCategory.SUPPLIER_REFUND }));
    expect(message).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_NAME_REQUIRED);
  });

  it('acepta SUPPLIER_PAYMENT con supplierName', async () => {
    const result = await createCashMovementSchema.validate(
      baseInput({ category: CashMovementCategory.SUPPLIER_PAYMENT, supplierName: 'Distribuidora SA' }),
    );
    expect(result.supplierName).toBe('Distribuidora SA');
  });

  it('no exige supplierName para STORE_EXPENSE', async () => {
    const result = await createCashMovementSchema.validate(baseInput());
    expect(result.supplierName).toBeUndefined();
  });
});

describe('monto y motivo', () => {
  it('rechaza un monto cero o negativo', async () => {
    const message = await errorMessageOf(baseInput({ amount: 0 }));
    expect(message).toBe(CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID);
  });

  it('rechaza más de dos decimales', async () => {
    const message = await errorMessageOf(baseInput({ amount: 100.123 }));
    expect(message).toBe(CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID);
  });

  it('rechaza un motivo vacío', async () => {
    const message = await errorMessageOf(baseInput({ reason: '  ' }));
    expect(message).toBe('errors.required');
  });
});
