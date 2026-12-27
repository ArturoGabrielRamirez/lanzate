/**
 * Balance screen components (cash registers stage 17, spec §4.14, §6.3)
 *
 * - `BalanceDifferencesTable`: a row whose shifts were all closed without a
 *   count shows "—" instead of "$ 0" in the difference at the close, the
 *   explained difference and the phone's short line (fix of review 1,
 *   finding 4); a row with some counted shifts shows its numbers and the
 *   "sin conteo" / "corrección" badges; adjustments in 0 show "—".
 * - `BalanceResultView`: one line per concept with the total; the notes
 *   (estimated costs only when the result says so, "no se filtra por caja ni
 *   cajero" only with that filter, basis and MP fees always); the info block
 *   with each line's note, or its empty text. A line in zero never reads
 *   "-$ 0,00".
 * - `BalancePageContent`: starts on "Flujo de caja"; "Resultado" shows the
 *   costs chips and switches variants without asking again; the capped period
 *   says so; nothing in the period shows the empty state; with a cash scope,
 *   the off-drawer expenses say why they are hidden; "Exportar CSV" downloads
 *   the file named after the store and the period, with the filters by name
 *   (archived register marked, anonymized cashier "Sin nombre", an unknown id
 *   as is) and the variant on screen.
 */

import { cleanup, fireEvent, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import type {
  BalanceDifferenceLine,
  BalanceFlow,
  BalanceReport,
  BalanceResult,
} from '@/features/cash-registers/types/cash-registers.types';
import { computeBalanceResult } from '@/features/cash-registers/utils/compute-balance-result';
import { formatCurrency } from '@/features/global/utils/format-currency';
import messages from '@/messages/es.json';

const downloads: { fileName: string; csv: string }[] = [];
mock.module('@/features/product-import/utils/download-csv-file', () => ({
  downloadCsvFile: (fileName: string, csv: string) => {
    downloads.push({ fileName, csv });
  },
}));

const { BalanceDifferencesTable } = await import('@/features/cash-registers/components/balance/balance-differences-table');
const { BalanceResultView } = await import('@/features/cash-registers/components/balance/balance-result-view');
const { BalancePageContent } = await import('@/features/cash-registers/components/balance/balance-page-content');

const t = messages.store.analytics.balance;
/** formatCurrency with its non-breaking space collapsed, as Testing Library's text matcher reads it. */
const money = (amount: number) => formatCurrency(amount).replace(/\s+/g, ' ');
const signed = (amount: number) => (amount > 0 ? `+${money(amount)}` : money(amount));

function diffLine(overrides: Partial<BalanceDifferenceLine> = {}): BalanceDifferenceLine {
  return {
    day: '2026-11-10',
    branchName: 'Centro',
    registerName: 'Caja 1',
    cashierName: 'Ana',
    shiftsCount: 1,
    uncountedShifts: 0,
    closingDifference: -150,
    adjustmentsTotal: 0,
    explainedDifference: -150,
    correctionsCount: 0,
    ...overrides,
  };
}

const FLOW: BalanceFlow = {
  collected: [{ group: 'REGISTER', method: 'CASH', customKey: null, methodLabel: null, amount: 5000, count: 2 }],
  collectedTotals: { REGISTER: 5000, NO_REGISTER: 0, ONLINE: 0 },
  collectedTotal: 5000,
  collectedByDay: [{ day: '2026-11-10', register: 5000, noRegister: 0, online: 0, total: 5000 }],
  refunds: [],
  refundsTotal: 0,
  movements: [],
  differences: [diffLine()],
  storeExpenses: [{ category: 'STORE_EXPENSE', amount: 300000, count: 1 }],
  storeExpensesTotal: 300000,
};

const WITH_COSTS: BalanceResult = {
  withCosts: true,
  lines: [
    { kind: 'NET_SALES', amount: 100000 },
    { kind: 'REFUNDS', amount: -10000 },
    { kind: 'COST_OF_GOODS', amount: -36000 },
    { kind: 'EXPENSE', category: 'SALARY_ADVANCE', source: 'DRAWER', amount: -2000 },
  ],
  total: 52000,
  info: [
    { category: 'SUPPLIER_PAYMENT', source: 'DRAWER', treatment: 'INFO_ALREADY_IN_COST', amount: 7000 },
    { category: 'OWNER_WITHDRAWAL', source: 'BETWEEN_SHIFTS', treatment: 'INFO_CASH_OUT', amount: 600 },
  ],
  hasEstimatedCosts: true,
};
const WITHOUT_COSTS: BalanceResult = { ...WITH_COSTS, withCosts: false, lines: WITH_COSTS.lines.slice(0, 2), total: 90000, hasEstimatedCosts: false };

function report(overrides: Partial<BalanceReport> = {}): BalanceReport {
  return {
    filters: { from: '2026-11-04', to: '2026-11-10', branchId: null, registerId: null, cashierUserId: null, rangeCapped: false },
    flow: FLOW,
    resultWithCosts: WITH_COSTS,
    resultWithoutCosts: WITHOUT_COSTS,
    hasCashScope: false,
    isEmpty: false,
    storeExpenseItems: [],
    ...overrides,
  };
}

const OPTIONS = {
  branches: [{ id: 'branch-1', name: 'Centro' }],
  registers: [
    { id: 'reg-1', name: 'Caja 1', branchId: 'branch-1', archived: false },
    { id: 'reg-old', name: 'Caja vieja', branchId: 'branch-1', archived: true },
  ],
  cashiers: [
    { userId: 'ana', name: 'Ana' },
    { userId: 'gone', name: null },
  ],
};

function renderPage(r: BalanceReport = report()) {
  return render(<BalancePageContent report={r} subdomain="lo-de-mauri" storeId="store-1" {...OPTIONS} />);
}

beforeEach(() => {
  downloads.length = 0;
});
afterEach(cleanup);

describe('BalanceDifferencesTable', () => {
  it('todos los turnos de la fila sin conteo: "—" en vez de "$ 0" (las dos columnas y la línea del celular)', () => {
    const view = render(
      <BalanceDifferencesTable lines={[diffLine({ uncountedShifts: 1, closingDifference: 0, explainedDifference: 0 })]} />,
    );
    expect(view.queryByText(money(0))).toBeNull();
    // closing difference, adjustments (0) and explained difference
    expect(view.getAllByText('—')).toHaveLength(3);
    expect(view.getByText(t.differences.explainedShort.replace('{amount}', '—'))).toBeTruthy();
    expect(view.getByText('1 sin conteo')).toBeTruthy();
  });

  it('con turnos contados: sus cifras con signo, y las insignias de sin conteo y corrección', () => {
    const view = render(
      <BalanceDifferencesTable
        lines={[diffLine({ shiftsCount: 3, uncountedShifts: 1, closingDifference: -150, adjustmentsTotal: 100, explainedDifference: 20, correctionsCount: 2 })]}
      />,
    );
    expect(view.getByText(money(-150))).toBeTruthy();
    expect(view.getByText(signed(100))).toBeTruthy();
    expect(view.getByText(signed(20))).toBeTruthy();
    expect(view.getByText(`Explicada: ${signed(20)}`)).toBeTruthy();
    expect(view.getByText('1 sin conteo')).toBeTruthy();
    expect(view.getByText('2 correcciones')).toBeTruthy();
    expect(view.getByText('Ana · 3 turnos')).toBeTruthy();
    expect(view.getByText('10/11/2026 · Caja 1 · Centro')).toBeTruthy();
  });

  it('cajero anonimizado: "Sin nombre"; ajustes en 0: "—"', () => {
    const view = render(<BalanceDifferencesTable lines={[diffLine({ cashierName: null })]} />);
    expect(view.getByText('Sin nombre · 1 turno')).toBeTruthy();
    expect(view.getAllByText('—')).toHaveLength(1);
  });
});

describe('BalanceResultView', () => {
  it('una línea por concepto, el total, y el bloque de información con la aclaración de cada línea', () => {
    const view = render(<BalanceResultView result={WITH_COSTS} hasCashScope={false} />);
    expect(view.getByText(t.result.lines.NET_SALES)).toBeTruthy();
    expect(view.getByText(signed(100000))).toBeTruthy();
    expect(view.getByText(t.result.lines.REFUNDS)).toBeTruthy();
    expect(view.getByText(t.result.lines.COST_OF_GOODS)).toBeTruthy();
    expect(view.getByText('Adelanto de sueldo (de caja)')).toBeTruthy();
    expect(view.getAllByText(signed(52000)).length).toBeGreaterThan(0);

    expect(view.getByText(t.result.info.title)).toBeTruthy();
    expect(view.getByText(t.result.info.notes.INFO_ALREADY_IN_COST)).toBeTruthy();
    expect(view.getByText(t.result.info.lineBetweenShifts)).toBeTruthy();
    expect(view.getByText(t.result.info.notes.INFO_CASH_OUT)).toBeTruthy();
    expect(view.getByText(money(7000))).toBeTruthy();
  });

  it('aclaraciones: costos estimados si los hay; base y comisiones de MP siempre; sin filtro de caja, no dice nada de eso', () => {
    const view = render(<BalanceResultView result={WITH_COSTS} hasCashScope={false} />);
    expect(view.getByText(t.result.estimatedCosts)).toBeTruthy();
    expect(view.getByText(t.result.basis)).toBeTruthy();
    expect(view.getByText(t.result.mpFees)).toBeTruthy();
    expect(view.queryByText(t.result.scopeIgnored)).toBeNull();
  });

  it('con filtro de caja o cajero: dice que el resultado no se filtra por ellos; sin estimados no avisa', () => {
    const view = render(<BalanceResultView result={WITHOUT_COSTS} hasCashScope />);
    expect(view.getByText(t.result.scopeIgnored)).toBeTruthy();
    expect(view.queryByText(t.result.estimatedCosts)).toBeNull();
  });

  it('sin pagos a proveedor ni retiros: el texto vacío del bloque de información', () => {
    const view = render(<BalanceResultView result={{ ...WITHOUT_COSTS, info: [] }} hasCashScope={false} />);
    expect(view.getByText(t.result.info.empty)).toBeTruthy();
  });

  it('un período con ventas y sin reembolsos ni costo: esas líneas no se leen "-$ 0,00"', () => {
    // The real path, util + view: computeBalanceResult with sales only. Before the
    // fix, "Reembolsos" and "Costo de lo vendido" came out as -0 (-(0 - 0)) and
    // formatSignedCash wrote "-$ 0,00"; round2 now normalizes them to 0.
    const result = computeBalanceResult(
      {
        salesAndCosts: {
          salesGross: 1210,
          salesTax: 210,
          refundsGross: 0,
          refundsTax: 0,
          soldCost: 0,
          restockedCost: 0,
          hasEstimatedCosts: false,
        },
        movements: [],
        storeExpenses: [],
      },
      { withCosts: true },
    );
    const view = render(<BalanceResultView result={result} hasCashScope={false} />);
    expect(view.queryAllByText(/^-\$\s?0,00$/)).toHaveLength(0);
    expect(view.getAllByText(/^\$\s?0,00$/)).toHaveLength(2);
  });
});

describe('BalancePageContent', () => {
  it('oculta los textos de las acciones en móvil y conserva sus iconos', () => {
    const view = renderPage();
    const newExpenseButton = view.getByRole('button', { name: t.storeExpenses.newButton });
    const exportButton = view.getByRole('button', { name: t.export.button });

    expect(newExpenseButton.querySelector('span.max-md\\:hidden')).toBeTruthy();
    expect(newExpenseButton.querySelector('svg')?.parentElement?.classList.contains('max-md:mr-0')).toBe(true);
    expect(exportButton.querySelector('span.max-md\\:hidden')).toBeTruthy();
    expect(exportButton.querySelector('svg')?.parentElement?.classList.contains('max-md:mr-0')).toBe(true);
  });

  it('arranca en "Flujo de caja", con el período y sin los chips de costos', () => {
    const view = renderPage();
    expect(view.getByText('Del 04/11/2026 al 10/11/2026')).toBeTruthy();
    expect(view.getByText(t.collected.title)).toBeTruthy();
    expect(view.queryByRole('button', { name: t.costs.with })).toBeNull();
    // "Resultado" is also the chip's label: look for a result line instead
    expect(view.queryByText(t.result.lines.NET_SALES)).toBeNull();
  });

  it('"Resultado" muestra los chips de costos; "Sin costos ni gastos" cambia de variante sin pedir de nuevo', () => {
    const view = renderPage();
    fireEvent.click(view.getByRole('button', { name: t.views.result }));
    expect(view.getByRole('button', { name: t.costs.with })).toBeTruthy();
    expect(view.getByText(t.result.lines.COST_OF_GOODS)).toBeTruthy();
    expect(view.getByText(t.result.estimatedCosts)).toBeTruthy();

    fireEvent.click(view.getByRole('button', { name: t.costs.without }));
    expect(view.queryByText(t.result.lines.COST_OF_GOODS)).toBeNull();
    expect(view.queryByText(t.result.estimatedCosts)).toBeNull();
    expect(view.getAllByText(signed(90000)).length).toBeGreaterThan(0);

    fireEvent.click(view.getByRole('button', { name: t.views.flow }));
    expect(view.queryByRole('button', { name: t.costs.without })).toBeNull();
    expect(view.getByText(t.collected.title)).toBeTruthy();
  });

  it('período acotado: lo dice debajo del período', () => {
    const view = renderPage(report({ filters: { ...report().filters, from: '2025-11-11', rangeCapped: true } }));
    expect(view.getByText('El período se acotó a 366 días: el balance empieza el 11/11/2025.')).toBeTruthy();
  });

  it('período sin acotar: no lo dice', () => {
    const view = renderPage();
    expect(view.queryByText(/se acotó/)).toBeNull();
  });

  it('sin nada en el período: el estado vacío, en las dos vistas', () => {
    const view = renderPage(report({ isEmpty: true }));
    expect(view.getByText(t.empty)).toBeTruthy();
    fireEvent.click(view.getByRole('button', { name: t.views.result }));
    expect(view.getByText(t.empty)).toBeTruthy();
    expect(view.queryByText(t.result.lines.NET_SALES)).toBeNull();
  });

  it('con filtro de caja: los gastos fuera de caja dicen por qué no se ven', () => {
    const view = renderPage(report({ hasCashScope: true, filters: { ...report().filters, registerId: 'reg-1' } }));
    expect(view.getByText(t.storeExpenses.hiddenByScope)).toBeTruthy();
    expect(view.queryByText(money(300000))).toBeNull();
  });

  it('el botón para volver lleva a Analíticas de la tienda', () => {
    const view = renderPage();
    expect(view.getByRole('link', { name: t.backToAnalytics }).getAttribute('href')).toContain('/stores/lo-de-mauri/analytics');
  });
});

describe('BalancePageContent: Exportar CSV', () => {
  it('baja el archivo con la tienda y el período en el nombre; sin filtros no hay líneas de filtro', () => {
    const view = renderPage();
    fireEvent.click(view.getByRole('button', { name: t.export.button }));
    expect(downloads).toHaveLength(1);
    expect(downloads[0].fileName).toBe('balance-lo-de-mauri-2026-11-04-2026-11-10.csv');
    const rows = downloads[0].csv.split('\r\n');
    expect(rows.slice(0, 4)).toEqual(['sep=;', t.pageTitle, 'Del 04/11/2026 al 10/11/2026', '']);
    // The variant on screen (with costs by default) and its notes
    expect(rows).toContain(t.result.titleWithCosts);
    expect(rows).toContain(t.result.estimatedCosts);
    expect(rows).toContain(t.result.basis);
    expect(rows).toContain(t.result.mpFees);
  });

  it('con filtros: sucursal por nombre, caja archivada marcada, cajero anonimizado "Sin nombre"', () => {
    const view = renderPage(
      report({ hasCashScope: true, filters: { ...report().filters, branchId: 'branch-1', registerId: 'reg-old', cashierUserId: 'gone' } }),
    );
    fireEvent.click(view.getByRole('button', { name: t.export.button }));
    const rows = downloads[0].csv.split('\r\n');
    expect(rows.slice(3, 6)).toEqual(['Sucursal;Centro', 'Caja;Caja vieja (archivada)', 'Cajero;Sin nombre']);
    expect(rows).toContain(t.result.scopeIgnored);
  });

  it('un id que no está entre las opciones va tal cual', () => {
    const view = renderPage(report({ filters: { ...report().filters, branchId: 'borrada', cashierUserId: 'nadie' } }));
    fireEvent.click(view.getByRole('button', { name: t.export.button }));
    const rows = downloads[0].csv.split('\r\n');
    expect(rows.slice(3, 5)).toEqual(['Sucursal;borrada', 'Cajero;nadie']);
  });

  it('exporta la variante que se está viendo: "Sin costos ni gastos" después de elegirla', () => {
    const view = renderPage();
    fireEvent.click(view.getByRole('button', { name: t.views.result }));
    fireEvent.click(view.getByRole('button', { name: t.costs.without }));
    fireEvent.click(view.getByRole('button', { name: t.export.button }));
    const rows = downloads[0].csv.split('\r\n');
    expect(rows).toContain(t.result.titleWithoutCosts);
    expect(rows).not.toContain(t.result.estimatedCosts);
    expect(rows).toContain('Total;90000,00');
  });

  // The CSV still writes 0,00 for that row: open in HALLAZGOS.md (review 2, finding 1), deliberately not pinned here
  it('una fila sin conteo dentro de la página: "—" en pantalla', () => {
    const r = report({ flow: { ...FLOW, differences: [diffLine({ uncountedShifts: 1, closingDifference: 0, explainedDifference: 0 })] } });
    const view = renderPage(r);
    expect(within(view.container).getAllByText('—')).toHaveLength(3);
  });
});
