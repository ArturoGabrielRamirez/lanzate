/**
 * computeBalanceResult — the balance "resultado" (cash registers stage 17,
 * spec §4.14, S10, P4 (a))
 *
 * - "Ventas sin impuestos" = Σ total − Σ tax; "Reembolsos" = −(refunds − their
 *   tax part), always two lines, even without costs.
 * - With costs and expenses: "Costo de lo vendido" = −(sold − restocked), and
 *   one line per category that subtracts (store expense, salary advance,
 *   "Otro"), drawer and outside apart, only with an amount, in the order of
 *   the expense categories.
 * - Supplier payments and withdrawals (owner's, closing, "Retirar efectivo"
 *   between shifts) never subtract: they go to "Información (no resta)" with
 *   their treatment and origin, with and without costs. Incomes never appear.
 * - "Incluye costos estimados" only with costs.
 * - Rounding to cents on the total. A zero line is 0, never -0 (it would
 *   read "-$ 0,00").
 */

import { describe, expect, it } from 'bun:test';

import type {
  BalanceMovementRow,
  BalanceResultInput,
  BalanceSalesAndCosts,
  BalanceStoreExpenseRow,
} from '@/features/cash-registers/types/cash-registers.types';
import { computeBalanceResult } from '@/features/cash-registers/utils/compute-balance-result';

function sales(overrides: Partial<BalanceSalesAndCosts> = {}): BalanceSalesAndCosts {
  return {
    salesGross: 121000,
    salesTax: 21000,
    refundsGross: 12100,
    refundsTax: 2100,
    soldCost: 40000,
    restockedCost: 4000,
    hasEstimatedCosts: false,
    ...overrides,
  };
}

function movement(overrides: Partial<BalanceMovementRow>): BalanceMovementRow {
  return { type: 'EXPENSE', category: 'STORE_EXPENSE', amount: 100, registerId: 'reg-1', shiftId: 'shift-1', cashierUserId: 'ana', ...overrides };
}

function input(movements: BalanceMovementRow[] = [], storeExpenses: BalanceStoreExpenseRow[] = [], salesAndCosts = sales()): BalanceResultInput {
  return { salesAndCosts, movements, storeExpenses };
}

describe('computeBalanceResult: ventas, reembolsos y costo', () => {
  it('con costos: ventas sin impuestos, reembolsos sin su impuesto y costo menos lo que volvió al stock', () => {
    const result = computeBalanceResult(input(), { withCosts: true });
    expect(result.lines).toEqual([
      { kind: 'NET_SALES', amount: 100000 },
      { kind: 'REFUNDS', amount: -10000 },
      { kind: 'COST_OF_GOODS', amount: -36000 },
    ]);
    expect(result.total).toBe(54000);
    expect(result.withCosts).toBe(true);
  });

  it('sin costos: solo ventas y reembolsos, en dos líneas', () => {
    const result = computeBalanceResult(input(), { withCosts: false });
    expect(result.lines).toEqual([
      { kind: 'NET_SALES', amount: 100000 },
      { kind: 'REFUNDS', amount: -10000 },
    ]);
    expect(result.total).toBe(90000);
    expect(result.withCosts).toBe(false);
  });

  it('sin ventas ni reembolsos: las dos líneas en 0 igual, y el costo en 0', () => {
    const empty = sales({ salesGross: 0, salesTax: 0, refundsGross: 0, refundsTax: 0, soldCost: 0, restockedCost: 0 });
    const result = computeBalanceResult(input([], [], empty), { withCosts: true });
    // The sign of the zero is checked in the next test and in balance-components.test.tsx
    expect(result.lines.map((line) => line.kind)).toEqual(['NET_SALES', 'REFUNDS', 'COST_OF_GOODS']);
    expect(result.lines.every((line) => line.amount === 0)).toBe(true);
    expect(result.total).toBe(0);
    expect(result.info).toEqual([]);
  });

  it('con ventas y sin reembolsos ni costo: "Reembolsos" y "Costo de lo vendido" dan 0, no -0', () => {
    // -(0 - 0) is -0, and formatSignedCash(-0) writes "-$ 0,00". Bun's toBe uses
    // Object.is, so it tells -0 from 0.
    const onlySales = sales({ salesGross: 1210, salesTax: 210, refundsGross: 0, refundsTax: 0, soldCost: 0, restockedCost: 0 });
    const result = computeBalanceResult(input([], [], onlySales), { withCosts: true });
    expect(result.lines.find((line) => line.kind === 'REFUNDS')?.amount).toBe(0);
    expect(result.lines.find((line) => line.kind === 'COST_OF_GOODS')?.amount).toBe(0);
    expect(result.total).toBe(1000);

    const withoutCosts = computeBalanceResult(input([], [], onlySales), { withCosts: false });
    expect(withoutCosts.lines.find((line) => line.kind === 'REFUNDS')?.amount).toBe(0);
  });

  it('el costo que volvió al stock igual al vendido: "Costo de lo vendido" da 0, no -0', () => {
    const result = computeBalanceResult(input([], [], sales({ soldCost: 500, restockedCost: 500 })), { withCosts: true });
    expect(result.lines.find((line) => line.kind === 'COST_OF_GOODS')?.amount).toBe(0);
  });

  it('redondea a centavos (0,1 + 0,2 no da 0,30000000000000004)', () => {
    const result = computeBalanceResult(
      input([movement({ amount: 0.1 }), movement({ amount: 0.2 })], [], sales({ salesGross: 0.3, salesTax: 0, refundsGross: 0, refundsTax: 0, soldCost: 0, restockedCost: 0 })),
      { withCosts: true },
    );
    expect(result.lines.find((line) => line.kind === 'EXPENSE')?.amount).toBe(-0.3);
    expect(result.total).toBe(0);
  });
});

describe('computeBalanceResult: qué resta (P4 (a))', () => {
  const movements = [
    movement({ category: 'STORE_EXPENSE', amount: 1000 }),
    movement({ category: 'STORE_EXPENSE', amount: 500, shiftId: 'shift-2' }),
    movement({ category: 'SALARY_ADVANCE', amount: 2000 }),
    movement({ category: 'OTHER_EXPENSE', amount: 300 }),
    movement({ category: 'SUPPLIER_PAYMENT', amount: 7000 }),
    movement({ category: 'OWNER_WITHDRAWAL', amount: 4000 }),
    movement({ category: 'CLOSING_WITHDRAWAL', amount: 9000 }),
    // "Retirar efectivo" with the register free: no shift
    movement({ category: 'OWNER_WITHDRAWAL', amount: 600, shiftId: null, cashierUserId: null }),
    // Incomes never enter the result
    movement({ type: 'INCOME', category: 'CHANGE_FUND', amount: 50000 }),
    movement({ type: 'INCOME', category: 'OWNER_CONTRIBUTION', amount: 800, shiftId: null, cashierUserId: null }),
    movement({ type: 'INCOME', category: 'SUPPLIER_REFUND', amount: 70 }),
    movement({ type: 'INCOME', category: 'OTHER_INCOME', amount: 10 }),
  ];
  const storeExpenses: BalanceStoreExpenseRow[] = [
    { category: 'STORE_EXPENSE', amount: 300000 },
    { category: 'OTHER_EXPENSE', amount: 200 },
    { category: 'SUPPLIER_PAYMENT', amount: 15000 },
    { category: 'OWNER_WITHDRAWAL', amount: 25000 },
  ];

  it('restan gastos del local, adelanto de sueldo y "Otro", de caja y fuera de caja, en el orden de las categorías', () => {
    const result = computeBalanceResult(input(movements, storeExpenses), { withCosts: true });
    expect(result.lines).toEqual([
      { kind: 'NET_SALES', amount: 100000 },
      { kind: 'REFUNDS', amount: -10000 },
      { kind: 'COST_OF_GOODS', amount: -36000 },
      { kind: 'EXPENSE', category: 'STORE_EXPENSE', source: 'DRAWER', amount: -1500 },
      { kind: 'EXPENSE', category: 'STORE_EXPENSE', source: 'OUTSIDE', amount: -300000 },
      { kind: 'EXPENSE', category: 'SALARY_ADVANCE', source: 'DRAWER', amount: -2000 },
      { kind: 'EXPENSE', category: 'OTHER_EXPENSE', source: 'DRAWER', amount: -300 },
      { kind: 'EXPENSE', category: 'OTHER_EXPENSE', source: 'OUTSIDE', amount: -200 },
    ]);
    expect(result.total).toBe(100000 - 10000 - 36000 - 1500 - 300000 - 2000 - 300 - 200);
  });

  it('no restan pago a proveedor ni retiros: salen en "Información (no resta)" con su aclaración y su origen', () => {
    const result = computeBalanceResult(input(movements, storeExpenses), { withCosts: true });
    expect(result.lines.some((line) => line.kind === 'EXPENSE' && ['SUPPLIER_PAYMENT', 'OWNER_WITHDRAWAL', 'CLOSING_WITHDRAWAL'].includes(line.category))).toBe(false);
    expect(result.info).toEqual([
      { category: 'SUPPLIER_PAYMENT', source: 'DRAWER', treatment: 'INFO_ALREADY_IN_COST', amount: 7000 },
      { category: 'SUPPLIER_PAYMENT', source: 'OUTSIDE', treatment: 'INFO_ALREADY_IN_COST', amount: 15000 },
      { category: 'OWNER_WITHDRAWAL', source: 'DRAWER', treatment: 'INFO_CASH_OUT', amount: 4000 },
      { category: 'OWNER_WITHDRAWAL', source: 'BETWEEN_SHIFTS', treatment: 'INFO_CASH_OUT', amount: 600 },
      { category: 'OWNER_WITHDRAWAL', source: 'OUTSIDE', treatment: 'INFO_CASH_OUT', amount: 25000 },
      { category: 'CLOSING_WITHDRAWAL', source: 'DRAWER', treatment: 'INFO_CASH_OUT', amount: 9000 },
    ]);
  });

  it('los ingresos (fondo de cambio, aportes, devolución de proveedor, otro) no aparecen ni en el resultado ni en la información', () => {
    const result = computeBalanceResult(input(movements, storeExpenses), { withCosts: true });
    const categories = [...result.lines.flatMap((line) => (line.kind === 'EXPENSE' ? [line.category] : [])), ...result.info.map((line) => line.category)];
    for (const income of ['CHANGE_FUND', 'OWNER_CONTRIBUTION', 'SUPPLIER_REFUND', 'OTHER_INCOME']) {
      expect(categories).not.toContain(income);
    }
  });

  it('sin costos: ningún gasto resta, pero el bloque de información sale igual', () => {
    const withCosts = computeBalanceResult(input(movements, storeExpenses), { withCosts: true });
    const withoutCosts = computeBalanceResult(input(movements, storeExpenses), { withCosts: false });
    expect(withoutCosts.lines.map((line) => line.kind)).toEqual(['NET_SALES', 'REFUNDS']);
    expect(withoutCosts.total).toBe(90000);
    expect(withoutCosts.info).toEqual(withCosts.info);
  });

  it('una categoría que resta sin monto no deja línea (ni en 0)', () => {
    const result = computeBalanceResult(input([movement({ category: 'SALARY_ADVANCE', amount: 2000 })]), { withCosts: true });
    expect(result.lines.filter((line) => line.kind === 'EXPENSE')).toEqual([
      { kind: 'EXPENSE', category: 'SALARY_ADVANCE', source: 'DRAWER', amount: -2000 },
    ]);
  });
});

describe('computeBalanceResult: costos estimados', () => {
  it('con costos y alguna línea estimada o sin costo: avisa', () => {
    const result = computeBalanceResult(input([], [], sales({ hasEstimatedCosts: true })), { withCosts: true });
    expect(result.hasEstimatedCosts).toBe(true);
  });

  it('sin costos no avisa, aunque haya estimados (no hay costo que advertir)', () => {
    const result = computeBalanceResult(input([], [], sales({ hasEstimatedCosts: true })), { withCosts: false });
    expect(result.hasEstimatedCosts).toBe(false);
  });

  it('sin estimados no avisa', () => {
    expect(computeBalanceResult(input(), { withCosts: true }).hasEstimatedCosts).toBe(false);
  });
});
