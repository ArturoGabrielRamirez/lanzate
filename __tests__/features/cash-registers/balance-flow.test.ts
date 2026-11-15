/**
 * Balance "Flujo de caja" — pure parts (cash registers stage 17, spec §4.14)
 *
 * - `groupByArgentinaDay`: a payment at 23:30 ART (02:30 UTC of the next day)
 *   counts on its Argentine day; 00:00 ART starts the next one; days sorted.
 * - `classifyBalancePayment`: "en cajas" with a shift; "cobros online" without
 *   one, with an MP payment id and a STOREFRONT order; "sin caja" otherwise
 *   (a POS MP payment without shift, a storefront payment without MP id).
 * - `classifyBalanceRefund`: drawer / outside by `cashSource`; otherwise MP;
 *   otherwise "sin dato".
 * - `summarizeBalanceFlow`: collected per group and method (custom methods
 *   apart), per group, in total and per day; refunds in the medium order;
 *   movements with the between-shifts ones on their own line and the register
 *   and cashier filters applied here; differences per closing day, branch,
 *   register and cashier with the shift history's three numbers, uncounted
 *   shifts counted apart; off-drawer expenses hidden with a cash scope.
 */

import { describe, expect, it } from 'bun:test';

import type {
  BalanceFlowInput,
  BalanceMovementRow,
  BalancePaymentRow,
  BalanceRefundRow,
  BalanceShiftDifferenceRow,
} from '@/features/cash-registers/types/cash-registers.types';
import { groupByArgentinaDay } from '@/features/cash-registers/utils/group-by-argentina-day';
import {
  classifyBalancePayment,
  classifyBalanceRefund,
  summarizeBalanceFlow,
} from '@/features/cash-registers/utils/summarize-balance-flow';

function payment(overrides: Partial<BalancePaymentRow> = {}): BalancePaymentRow {
  return {
    method: 'CASH',
    customKey: null,
    methodLabel: null,
    amount: 1000,
    paidAt: new Date('2026-11-10T15:00:00Z'),
    cashShiftId: 'shift-1',
    hasMpPaymentId: false,
    channel: 'POS',
    ...overrides,
  };
}

function movement(overrides: Partial<BalanceMovementRow> = {}): BalanceMovementRow {
  return { type: 'EXPENSE', category: 'STORE_EXPENSE', amount: 100, registerId: 'reg-1', shiftId: 'shift-1', cashierUserId: 'ana', ...overrides };
}

function shift(overrides: Partial<BalanceShiftDifferenceRow> = {}): BalanceShiftDifferenceRow {
  return {
    shiftId: 'shift-1',
    closedAt: new Date('2026-11-10T21:00:00Z'),
    branchId: 'centro',
    branchName: 'Centro',
    registerId: 'reg-1',
    registerName: 'Caja 1',
    cashierUserId: 'ana',
    cashierName: 'Ana',
    closingExpectedCash: 1000,
    closingCountedCash: 900,
    correctedCountedCash: null,
    correctionsCount: 0,
    adjustments: [],
    ...overrides,
  };
}

function flowInput(overrides: Partial<BalanceFlowInput> = {}): BalanceFlowInput {
  return { payments: [], refunds: [], movements: [], shifts: [], storeExpenses: [], registerId: null, cashierUserId: null, ...overrides };
}

describe('groupByArgentinaDay', () => {
  it('un pago a las 23:30 ART (02:30 UTC del día siguiente) cuenta en su día argentino', () => {
    const groups = groupByArgentinaDay(
      [{ id: 'late', at: new Date('2026-11-11T02:30:00Z') }, { id: 'noon', at: new Date('2026-11-10T15:00:00Z') }],
      (item) => item.at,
    );
    expect(groups).toEqual([{ day: '2026-11-10', items: [{ id: 'late', at: new Date('2026-11-11T02:30:00Z') }, { id: 'noon', at: new Date('2026-11-10T15:00:00Z') }] }]);
  });

  it('las 00:00 ART (03:00 UTC) ya son del día siguiente; 23:59:59.999 ART todavía no', () => {
    const groups = groupByArgentinaDay(
      [new Date('2026-11-11T03:00:00.000Z'), new Date('2026-11-11T02:59:59.999Z')],
      (at) => at,
    );
    expect(groups.map((group) => [group.day, group.items.length])).toEqual([
      ['2026-11-10', 1],
      ['2026-11-11', 1],
    ]);
  });

  it('los días van del más viejo al más nuevo, aunque lleguen desordenados (y cruzando de mes)', () => {
    const groups = groupByArgentinaDay(
      [new Date('2026-12-01T12:00:00Z'), new Date('2026-11-30T12:00:00Z'), new Date('2026-11-05T12:00:00Z')],
      (at) => at,
    );
    expect(groups.map((group) => group.day)).toEqual(['2026-11-05', '2026-11-30', '2026-12-01']);
  });

  it('sin elementos, sin días', () => {
    expect(groupByArgentinaDay([], (at: Date) => at)).toEqual([]);
  });
});

describe('classifyBalancePayment', () => {
  it('con turno: en cajas (aunque sea de Mercado Pago o de la tienda online)', () => {
    expect(classifyBalancePayment(payment())).toBe('REGISTER');
    expect(classifyBalancePayment(payment({ method: 'MERCADOPAGO', hasMpPaymentId: true, channel: 'STOREFRONT' }))).toBe('REGISTER');
  });

  it('sin turno, con pago de MP y orden de la tienda online: cobros online', () => {
    expect(classifyBalancePayment(payment({ cashShiftId: null, method: 'MERCADOPAGO', hasMpPaymentId: true, channel: 'STOREFRONT' }))).toBe('ONLINE');
  });

  it('sin turno en el POS (aunque sea MP verificado), o de la tienda online sin pago de MP: sin caja', () => {
    expect(classifyBalancePayment(payment({ cashShiftId: null }))).toBe('NO_REGISTER');
    expect(classifyBalancePayment(payment({ cashShiftId: null, method: 'MERCADOPAGO', hasMpPaymentId: true, channel: 'POS' }))).toBe('NO_REGISTER');
    expect(classifyBalancePayment(payment({ cashShiftId: null, method: 'TRANSFER', channel: 'STOREFRONT' }))).toBe('NO_REGISTER');
  });
});

describe('classifyBalanceRefund', () => {
  const refund = (overrides: Partial<BalanceRefundRow>): BalanceRefundRow => ({ amount: 100, cashSource: null, isMercadoPago: false, ...overrides });

  it('efectivo de la caja y fuera de la caja según lo que guardó la devolución', () => {
    expect(classifyBalanceRefund(refund({ cashSource: 'CASH_DRAWER' }))).toBe('DRAWER');
    expect(classifyBalanceRefund(refund({ cashSource: 'OUTSIDE_DRAWER' }))).toBe('OUTSIDE');
  });

  it('sin medio local: Mercado Pago si volvió por MP; si no, sin dato', () => {
    expect(classifyBalanceRefund(refund({ isMercadoPago: true }))).toBe('MERCADOPAGO');
    expect(classifyBalanceRefund(refund({}))).toBe('UNKNOWN');
  });
});

describe('summarizeBalanceFlow: cobrado', () => {
  const payments = [
    payment({ amount: 1000 }),
    payment({ amount: 500, paidAt: new Date('2026-11-11T02:30:00Z') }), // 23:30 ART of the 10th
    payment({ method: 'MERCADOPAGO', amount: 3000, hasMpPaymentId: true }),
    payment({ method: 'OTHER', customKey: 'vale', methodLabel: 'Vale', amount: 200 }),
    payment({ method: 'OTHER', customKey: 'cheque', methodLabel: 'Cheque', amount: 700 }),
    payment({ cashShiftId: null, amount: 400, paidAt: new Date('2026-11-12T15:00:00Z') }),
    payment({ cashShiftId: null, method: 'MERCADOPAGO', hasMpPaymentId: true, channel: 'STOREFRONT', amount: 2500, paidAt: new Date('2026-11-12T15:00:00Z') }),
  ];

  it('por grupo y método: en cajas, sin caja y online, los métodos propios cada uno en su línea, el mayor primero', () => {
    const flow = summarizeBalanceFlow(flowInput({ payments }));
    expect(flow.collected.map((line) => [line.group, line.method, line.customKey, line.amount, line.count])).toEqual([
      ['REGISTER', 'MERCADOPAGO', null, 3000, 1],
      ['REGISTER', 'CASH', null, 1500, 2],
      ['REGISTER', 'OTHER', 'cheque', 700, 1],
      ['REGISTER', 'OTHER', 'vale', 200, 1],
      ['NO_REGISTER', 'CASH', null, 400, 1],
      ['ONLINE', 'MERCADOPAGO', null, 2500, 1],
    ]);
    expect(flow.collected.find((line) => line.customKey === 'vale')?.methodLabel).toBe('Vale');
    expect(flow.collectedTotals).toEqual({ REGISTER: 5400, NO_REGISTER: 400, ONLINE: 2500 });
    expect(flow.collectedTotal).toBe(8300);
  });

  it('por día argentino: el de las 23:30 suma en el 10, no en el 11', () => {
    const flow = summarizeBalanceFlow(flowInput({ payments }));
    expect(flow.collectedByDay).toEqual([
      { day: '2026-11-10', register: 5400, noRegister: 0, online: 0, total: 5400 },
      { day: '2026-11-12', register: 0, noRegister: 400, online: 2500, total: 2900 },
    ]);
  });

  it('sin cobros: todo en cero y sin días', () => {
    const flow = summarizeBalanceFlow(flowInput());
    expect(flow.collected).toEqual([]);
    expect(flow.collectedTotals).toEqual({ REGISTER: 0, NO_REGISTER: 0, ONLINE: 0 });
    expect(flow.collectedTotal).toBe(0);
    expect(flow.collectedByDay).toEqual([]);
  });
});

describe('summarizeBalanceFlow: devoluciones', () => {
  it('por medio, en el orden caja, fuera de caja, MP, sin dato; solo los que tienen devoluciones', () => {
    const flow = summarizeBalanceFlow(
      flowInput({
        refunds: [
          { amount: 100, cashSource: null, isMercadoPago: false },
          { amount: 300, cashSource: null, isMercadoPago: true },
          { amount: 200, cashSource: 'CASH_DRAWER', isMercadoPago: false },
          { amount: 50, cashSource: 'CASH_DRAWER', isMercadoPago: false },
        ],
      }),
    );
    expect(flow.refunds).toEqual([
      { medium: 'DRAWER', amount: 250, count: 2 },
      { medium: 'MERCADOPAGO', amount: 300, count: 1 },
      { medium: 'UNKNOWN', amount: 100, count: 1 },
    ]);
    expect(flow.refundsTotal).toBe(650);
  });
});

describe('summarizeBalanceFlow: movimientos', () => {
  const movements = [
    movement({ category: 'STORE_EXPENSE', amount: 100 }),
    movement({ category: 'STORE_EXPENSE', amount: 50, registerId: 'reg-2', shiftId: 'shift-2', cashierUserId: 'beto' }),
    movement({ category: 'OWNER_WITHDRAWAL', amount: 600, shiftId: null, cashierUserId: null }),
    movement({ category: 'OWNER_WITHDRAWAL', amount: 400 }),
    movement({ type: 'INCOME', category: 'CHANGE_FUND', amount: 5000 }),
    movement({ type: 'INCOME', category: 'OWNER_CONTRIBUTION', amount: 800, registerId: 'reg-2', shiftId: null, cashierUserId: null }),
  ];

  it('por tipo y categoría, ingresos primero, y "Retirar/Aportar efectivo" (sin turno) en su propia línea', () => {
    const flow = summarizeBalanceFlow(flowInput({ movements }));
    expect(flow.movements).toEqual([
      { type: 'INCOME', category: 'CHANGE_FUND', betweenShifts: false, amount: 5000, count: 1 },
      { type: 'INCOME', category: 'OWNER_CONTRIBUTION', betweenShifts: true, amount: 800, count: 1 },
      { type: 'EXPENSE', category: 'STORE_EXPENSE', betweenShifts: false, amount: 150, count: 2 },
      { type: 'EXPENSE', category: 'OWNER_WITHDRAWAL', betweenShifts: false, amount: 400, count: 1 },
      { type: 'EXPENSE', category: 'OWNER_WITHDRAWAL', betweenShifts: true, amount: 600, count: 1 },
    ]);
  });

  it('filtro de caja: solo los de esa caja (los de entre turnos de esa caja también)', () => {
    const flow = summarizeBalanceFlow(flowInput({ movements, registerId: 'reg-2' }));
    expect(flow.movements.map((line) => [line.category, line.betweenShifts, line.amount])).toEqual([
      ['OWNER_CONTRIBUTION', true, 800],
      ['STORE_EXPENSE', false, 50],
    ]);
  });

  it('filtro de cajero: solo los de sus turnos (los de entre turnos no son de nadie)', () => {
    const flow = summarizeBalanceFlow(flowInput({ movements, cashierUserId: 'ana' }));
    expect(flow.movements.map((line) => [line.category, line.amount])).toEqual([
      ['CHANGE_FUND', 5000],
      ['STORE_EXPENSE', 100],
      ['OWNER_WITHDRAWAL', 400],
    ]);
  });
});

describe('summarizeBalanceFlow: diferencias', () => {
  it('suma las tres cifras por día argentino de cierre, sucursal, caja y cajero; el más nuevo primero', () => {
    const flow = summarizeBalanceFlow(
      flowInput({
        shifts: [
          // Two of Ana on Caja 1, the 10th (one closed 23:30 ART = 02:30 UTC of the 11th)
          shift({ shiftId: 's1', closingExpectedCash: 1000, closingCountedCash: 900, adjustments: [{ method: 'CASH', amount: -100 }] }),
          shift({ shiftId: 's2', closedAt: new Date('2026-11-11T02:30:00Z'), closingExpectedCash: 500, closingCountedCash: 520 }),
          // Beto on Caja 2, the 11th, corrected twice: the latest (1.000) is in force
          shift({
            shiftId: 's3',
            closedAt: new Date('2026-11-11T15:00:00Z'),
            registerId: 'reg-2',
            registerName: 'Caja 2',
            cashierUserId: 'beto',
            cashierName: 'Beto',
            closingExpectedCash: 1000,
            closingCountedCash: 800,
            correctedCountedCash: 1000,
            correctionsCount: 2,
          }),
        ],
      }),
    );
    expect(flow.differences).toEqual([
      {
        day: '2026-11-11',
        branchName: 'Centro',
        registerName: 'Caja 2',
        cashierName: 'Beto',
        shiftsCount: 1,
        uncountedShifts: 0,
        closingDifference: -200,
        adjustmentsTotal: 0,
        explainedDifference: 0,
        correctionsCount: 2,
      },
      {
        day: '2026-11-10',
        branchName: 'Centro',
        registerName: 'Caja 1',
        cashierName: 'Ana',
        shiftsCount: 2,
        uncountedShifts: 0,
        // −100 + 20
        closingDifference: -80,
        adjustmentsTotal: -100,
        // 900 − (1000 − 100) = 0, plus 520 − 500 = 20
        explainedDifference: 20,
        correctionsCount: 0,
      },
    ]);
  });

  it('un turno cerrado sin conteo no suma diferencia y se cuenta aparte', () => {
    const flow = summarizeBalanceFlow(
      flowInput({ shifts: [shift({ shiftId: 's1', closingCountedCash: null }), shift({ shiftId: 's2', closingExpectedCash: 300, closingCountedCash: 250 })] }),
    );
    expect(flow.differences).toHaveLength(1);
    expect(flow.differences[0]).toMatchObject({ shiftsCount: 2, uncountedShifts: 1, closingDifference: -50, explainedDifference: -50 });
  });

  it('todos sin conteo: la fila queda con las cifras en 0 y uncountedShifts = shiftsCount (la pantalla pone "—")', () => {
    const flow = summarizeBalanceFlow(flowInput({ shifts: [shift({ closingCountedCash: null })] }));
    expect(flow.differences[0]).toMatchObject({ shiftsCount: 1, uncountedShifts: 1, closingDifference: 0, explainedDifference: 0 });
  });

  it('el mismo día y caja con dos cajeros: dos filas; un cajero anonimizado (null) queda en su propia fila', () => {
    const flow = summarizeBalanceFlow(
      flowInput({ shifts: [shift({ shiftId: 's1' }), shift({ shiftId: 's2', cashierUserId: 'gone', cashierName: null })] }),
    );
    expect(flow.differences.map((line) => line.cashierName)).toEqual([null, 'Ana']);
  });
});

describe('summarizeBalanceFlow: gastos fuera de caja', () => {
  const storeExpenses = [
    { category: 'OTHER_EXPENSE' as const, amount: 200 },
    { category: 'STORE_EXPENSE' as const, amount: 300000 },
    { category: 'STORE_EXPENSE' as const, amount: 1000 },
  ];

  it('por categoría, en el orden de las categorías, con su total', () => {
    const flow = summarizeBalanceFlow(flowInput({ storeExpenses }));
    expect(flow.storeExpenses).toEqual([
      { category: 'STORE_EXPENSE', amount: 301000, count: 2 },
      { category: 'OTHER_EXPENSE', amount: 200, count: 1 },
    ]);
    expect(flow.storeExpensesTotal).toBe(301200);
  });

  it('con filtro de caja o de cajero no salen (no son de ninguna caja ni cajero)', () => {
    expect(summarizeBalanceFlow(flowInput({ storeExpenses, registerId: 'reg-1' })).storeExpenses).toEqual([]);
    const byCashier = summarizeBalanceFlow(flowInput({ storeExpenses, cashierUserId: 'ana' }));
    expect(byCashier.storeExpenses).toEqual([]);
    expect(byCashier.storeExpensesTotal).toBe(0);
  });
});
