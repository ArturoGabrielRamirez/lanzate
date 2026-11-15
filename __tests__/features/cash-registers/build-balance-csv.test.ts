/**
 * buildBalanceCsv — the balance export (cash registers stage 17, spec §4.14)
 *
 * - Same format as the product import: `sep=;` first line, `;` columns, CRLF,
 *   decimal comma without thousands separator, negatives as `-1234,56`.
 * - Header: title, period, and one line per active filter with its name
 *   (fix of review 1, finding 1); none without filters.
 * - Every section in order: collected per group and method with total,
 *   collected per day, refunds per medium with total, movements, differences
 *   per closing day, off-drawer expenses with total, the result shown (with or
 *   without costs) and its "Información (no resta)" block.
 * - A differences row whose shifts were all closed without a count leaves the
 *   two difference cells empty, like the screen's "—" (review 2, finding 1).
 * - Under the result's total, the same notes as the screen (fix of review 1):
 *   estimated costs only when the result says so, "the result ignores the
 *   register/cashier filter" only with that filter, and always the basis of
 *   the sales and the Mercado Pago fees.
 * - A cell with `;` or starting with `=` is escaped (from `buildCsvText`).
 */

import { describe, expect, it } from 'bun:test';

import type {
  BalanceCsvLabels,
  BalanceFlow,
  BalanceReport,
  BalanceResult,
} from '@/features/cash-registers/types/cash-registers.types';
import { buildBalanceCsv } from '@/features/cash-registers/utils/build-balance-csv';

const EMPTY_FLOW: BalanceFlow = {
  collected: [],
  collectedTotals: { REGISTER: 0, NO_REGISTER: 0, ONLINE: 0 },
  collectedTotal: 0,
  collectedByDay: [],
  refunds: [],
  refundsTotal: 0,
  movements: [],
  differences: [],
  storeExpenses: [],
  storeExpensesTotal: 0,
};

const FLOW: BalanceFlow = {
  collected: [
    { group: 'REGISTER', method: 'CASH', customKey: null, methodLabel: null, amount: 1234.5, count: 3 },
    { group: 'ONLINE', method: 'MERCADOPAGO', customKey: null, methodLabel: null, amount: 2500, count: 1 },
  ],
  collectedTotals: { REGISTER: 1234.5, NO_REGISTER: 0, ONLINE: 2500 },
  collectedTotal: 3734.5,
  collectedByDay: [{ day: '2026-11-10', register: 1234.5, noRegister: 0, online: 2500, total: 3734.5 }],
  refunds: [{ medium: 'DRAWER', amount: 100, count: 1 }],
  refundsTotal: 100,
  movements: [{ type: 'EXPENSE', category: 'OWNER_WITHDRAWAL', betweenShifts: true, amount: 600, count: 1 }],
  differences: [
    {
      day: '2026-11-10',
      branchName: 'Centro',
      registerName: 'Caja 1',
      cashierName: null,
      shiftsCount: 2,
      uncountedShifts: 0,
      closingDifference: -80,
      adjustmentsTotal: -100,
      explainedDifference: 20,
      correctionsCount: 1,
    },
  ],
  storeExpenses: [{ category: 'STORE_EXPENSE', amount: 300000, count: 1 }],
  storeExpensesTotal: 300000,
};

const RESULT: BalanceResult = {
  withCosts: true,
  lines: [
    { kind: 'NET_SALES', amount: 100000 },
    { kind: 'REFUNDS', amount: -10000 },
    { kind: 'COST_OF_GOODS', amount: -36000 },
    { kind: 'EXPENSE', category: 'STORE_EXPENSE', source: 'OUTSIDE', amount: -300000 },
  ],
  total: -246000,
  info: [{ category: 'SUPPLIER_PAYMENT', source: 'DRAWER', treatment: 'INFO_ALREADY_IN_COST', amount: 7000 }],
  hasEstimatedCosts: false,
};

function report(overrides: Partial<BalanceReport> = {}): BalanceReport {
  return {
    filters: { from: '2026-11-04', to: '2026-11-10', branchId: null, registerId: null, cashierUserId: null, rangeCapped: false },
    flow: FLOW,
    resultWithCosts: RESULT,
    resultWithoutCosts: { ...RESULT, withCosts: false, lines: RESULT.lines.slice(0, 2), total: 90000 },
    hasCashScope: false,
    isEmpty: false,
    storeExpenseItems: [],
    ...overrides,
  };
}

function labels(overrides: Partial<BalanceCsvLabels> = {}): BalanceCsvLabels {
  return {
    title: 'Balance general',
    period: 'Del 04/11/2026 al 10/11/2026',
    filters: [],
    notes: { estimatedCosts: 'NOTA costos estimados', scopeIgnored: 'NOTA sin caja ni cajero', basis: 'NOTA base', mpFees: 'NOTA comisiones MP' },
    sections: {
      collected: 'Cobrado por método',
      collectedByDay: 'Cobrado por día',
      refunds: 'Devoluciones',
      movements: 'Movimientos de caja',
      differences: 'Diferencias por día de cierre',
      storeExpenses: 'Gastos fuera de caja',
      result: 'Resultado con costos y gastos',
      info: 'Información (no resta)',
    },
    columns: {
      group: 'Grupo',
      method: 'Método',
      amount: 'Monto',
      count: 'Cantidad',
      day: 'Día',
      total: 'Total',
      medium: 'Medio',
      type: 'Tipo',
      category: 'Categoría',
      branch: 'Sucursal',
      register: 'Caja',
      cashier: 'Cajero',
      shifts: 'Turnos',
      closingDifference: 'Diferencia al cierre',
      adjustments: 'Ajustes posteriores',
      explainedDifference: 'Diferencia explicada',
      corrections: 'Correcciones',
      concept: 'Concepto',
      note: 'Aclaración',
    },
    total: 'Total',
    groupName: (group) => ({ REGISTER: 'En cajas', NO_REGISTER: 'Sin caja', ONLINE: 'Cobros online' })[group],
    methodName: (line) => line.methodLabel ?? line.method,
    mediumName: (medium) => medium,
    movementTypeName: (type) => type,
    movementName: (line) => (line.betweenShifts ? 'Retirar efectivo (caja libre)' : line.category),
    categoryName: (category) => category,
    cashierName: (name) => name ?? 'Sin nombre',
    resultLineName: (line) => (line.kind === 'EXPENSE' ? `${line.category} (${line.source})` : line.kind),
    infoLineName: (line) => `${line.category} (${line.source})`,
    infoNote: (line) => line.treatment,
    ...overrides,
  };
}

const lines = (csv: string) => csv.split('\r\n');

describe('buildBalanceCsv: formato', () => {
  it('primera línea sep=;, columnas con ;, líneas CRLF y termina en CRLF', () => {
    const csv = buildBalanceCsv(report(), RESULT, labels());
    expect(csv.startsWith('sep=;\r\n')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
    expect(csv.includes('\n') && !csv.replace(/\r\n/g, '').includes('\n')).toBe(true);
  });

  it('montos con coma decimal, dos decimales, sin separador de miles; los negativos con signo', () => {
    const rows = lines(buildBalanceCsv(report(), RESULT, labels()));
    expect(rows).toContain('En cajas;CASH;3;1234,50');
    expect(rows).toContain('Total;;;3734,50');
    expect(rows).toContain('STORE_EXPENSE (OUTSIDE);-300000,00');
    expect(rows).toContain('Total;-246000,00');
  });

  it('una celda con ; va entre comillas y una que empieza con = no se lee como fórmula', () => {
    const rows = lines(buildBalanceCsv(report(), RESULT, labels({ filters: [{ label: 'Caja', name: '=HYPERLINK("x")' }, { label: 'Sucursal', name: 'Centro; Norte' }] })));
    expect(rows).toContain(`Caja;"'=HYPERLINK(""x"")"`);
    expect(rows).toContain('Sucursal;"Centro; Norte"');
  });
});

describe('buildBalanceCsv: encabezado y filtros', () => {
  it('sin filtros: título, período y una línea en blanco', () => {
    const rows = lines(buildBalanceCsv(report(), RESULT, labels()));
    expect(rows.slice(0, 5)).toEqual(['sep=;', 'Balance general', 'Del 04/11/2026 al 10/11/2026', '', 'Cobrado por método']);
  });

  it('con filtros: una línea por filtro activo, con su nombre, debajo del período', () => {
    const rows = lines(
      buildBalanceCsv(
        report(),
        RESULT,
        labels({
          filters: [
            { label: 'Sucursal', name: 'Centro' },
            { label: 'Caja', name: 'Caja 2 (archivada)' },
            { label: 'Cajero', name: 'Ana' },
          ],
        }),
      ),
    );
    expect(rows.slice(0, 7)).toEqual([
      'sep=;',
      'Balance general',
      'Del 04/11/2026 al 10/11/2026',
      'Sucursal;Centro',
      'Caja;Caja 2 (archivada)',
      'Cajero;Ana',
      '',
    ]);
  });
});

describe('buildBalanceCsv: secciones', () => {
  it('todas las secciones, en orden, con sus encabezados y filas', () => {
    const rows = lines(buildBalanceCsv(report(), RESULT, labels()));
    const order = [
      'Cobrado por método',
      'Cobrado por día',
      'Devoluciones',
      'Movimientos de caja',
      'Diferencias por día de cierre',
      'Gastos fuera de caja',
      'Resultado con costos y gastos',
      'Información (no resta)',
    ].map((title) => rows.indexOf(title));
    expect(order.every((index) => index > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);

    expect(rows).toContain('Día;En cajas;Sin caja;Cobros online;Total');
    expect(rows).toContain('2026-11-10;1234,50;0,00;2500,00;3734,50');
    expect(rows).toContain('DRAWER;1;100,00');
    expect(rows).toContain('Total;;100,00');
    expect(rows).toContain('EXPENSE;Retirar efectivo (caja libre);1;600,00');
    expect(rows).toContain('Día;Sucursal;Caja;Cajero;Turnos;Diferencia al cierre;Ajustes posteriores;Diferencia explicada;Correcciones');
    // Anonymized cashier: the label's name
    expect(rows).toContain('2026-11-10;Centro;Caja 1;Sin nombre;2;-80,00;-100,00;20,00;1');
    expect(rows).toContain('STORE_EXPENSE;1;300000,00');
    expect(rows).toContain('Total;;300000,00');
    expect(rows).toContain('NET_SALES;100000,00');
    expect(rows).toContain('Concepto;Monto;Aclaración');
    expect(rows).toContain('SUPPLIER_PAYMENT (DRAWER);7000,00;INFO_ALREADY_IN_COST');
  });

  it('diferencias: una fila con todos los turnos sin conteo deja vacías las dos diferencias (como el "—" de la pantalla); con alguno contado, las escribe', () => {
    const uncounted = { ...FLOW.differences[0], registerName: 'Caja 2', cashierName: 'Beto', shiftsCount: 2, uncountedShifts: 2, closingDifference: 0, adjustmentsTotal: 0, explainedDifference: 0, correctionsCount: 0 };
    const partly = { ...FLOW.differences[0], registerName: 'Caja 3', cashierName: 'Ana', shiftsCount: 2, uncountedShifts: 1, closingDifference: 0, adjustmentsTotal: 50, explainedDifference: -50, correctionsCount: 0 };
    const rows = lines(buildBalanceCsv(report({ flow: { ...FLOW, differences: [uncounted, partly] } }), RESULT, labels()));
    // Shifts and adjustments are still written; only the two differences are empty
    expect(rows).toContain('2026-11-10;Centro;Caja 2;Beto;2;;0,00;;0');
    expect(rows).toContain('2026-11-10;Centro;Caja 3;Ana;2;0,00;50,00;-50,00;0');
  });

  it('exporta la variante del resultado que recibe (sin costos: sin costo ni gastos)', () => {
    const r = report();
    const rows = lines(buildBalanceCsv(r, r.resultWithoutCosts, labels()));
    expect(rows).toContain('Total;90000,00');
    expect(rows).not.toContain('COST_OF_GOODS;-36000,00');
  });

  it('sin datos: las secciones salen igual, con sus totales en 0', () => {
    const rows = lines(buildBalanceCsv(report({ flow: EMPTY_FLOW }), { ...RESULT, lines: [], total: 0, info: [] }, labels()));
    expect(rows).toContain('Total;;;0,00');
    expect(rows).toContain('Total;0,00');
  });
});

describe('buildBalanceCsv: aclaraciones debajo del resultado', () => {
  function notesAfterTotal(csv: string): string[] {
    const rows = lines(csv);
    const start = rows.indexOf('Total;-246000,00') + 1;
    return rows.slice(start, rows.indexOf('', start));
  }

  it('siempre la base de las ventas y las comisiones de MP; sin costos estimados ni filtro, nada más', () => {
    expect(notesAfterTotal(buildBalanceCsv(report(), RESULT, labels()))).toEqual(['NOTA base', 'NOTA comisiones MP']);
  });

  it('con costos estimados en el resultado: el aviso primero', () => {
    const csv = buildBalanceCsv(report(), { ...RESULT, hasEstimatedCosts: true }, labels());
    expect(notesAfterTotal(csv)).toEqual(['NOTA costos estimados', 'NOTA base', 'NOTA comisiones MP']);
  });

  it('con filtro de caja o cajero: dice que el resultado no se filtra por ellos', () => {
    const csv = buildBalanceCsv(report({ hasCashScope: true }), { ...RESULT, hasEstimatedCosts: true }, labels());
    expect(notesAfterTotal(csv)).toEqual(['NOTA costos estimados', 'NOTA sin caja ni cajero', 'NOTA base', 'NOTA comisiones MP']);
  });

  it('la aclaración de cada línea de información va en su columna', () => {
    const rows = lines(buildBalanceCsv(report(), RESULT, labels()));
    expect(rows[rows.length - 2]).toBe('SUPPLIER_PAYMENT (DRAWER);7000,00;INFO_ALREADY_IN_COST');
  });
});
