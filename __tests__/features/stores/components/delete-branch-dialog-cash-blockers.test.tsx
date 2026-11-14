/**
 * DeleteBranchDialog — the `hasCashBlockers` step (cajas spec §4.12, S7; tasks.md etapa 14b)
 *
 * Before the confirm and stock steps the dialog tells the user what the branch's cash registers
 * still hold: an open shift, cash left inside, pending supplier payments. It lists only the ones
 * that apply, in the order of `BRANCH_CASH_BLOCKER_ITEMS`, each with how to resolve it, and offers
 * only "Cerrar" (the services enforce the same rules again on confirm).
 *
 * Priority of the dead ends: last branch → open orders → cash blockers → the normal steps. A hint
 * that fails to load does not stop the flow.
 *
 * The actions the dialog calls are mocked; the texts are the real Spanish ones.
 */

import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import type { BranchCashBlockers } from '@/features/cash-registers/types/cash-registers.types';
import { BRANCH_CASH_BLOCKER_ITEMS } from '@/features/stores/constants/branch-cash-blockers.constants';
import messages from '@/messages/es.json';

// The first render also pays the dynamic imports: slow when the runner is busy.
setDefaultTimeout(30000);

const flow = messages.store.branches.deleteFlow;

const NO_BLOCKERS: BranchCashBlockers = { hasOpenShifts: false, hasCashInRegisters: false, hasPendingSupplierPayments: false };

interface Answers {
  branches: Array<{ id: string; name: string; isMain: boolean }>;
  hasOpenOrders: boolean;
  blockers: { hasError: boolean; payload: BranchCashBlockers | null };
}

const BRANCH_ID = 'branch-1';
const TWO_BRANCHES = [
  { id: BRANCH_ID, name: 'Norte', isMain: false },
  { id: 'branch-2', name: 'Principal', isMain: true },
];

let answers: Answers;

mock.module('@/features/stores/actions/get-store-branches.action', () => ({
  getStoreBranchesAction: async () => ({ hasError: false, message: 'ok', payload: answers.branches }),
}));
mock.module('@/features/stores/actions/get-branch-stock-summary.action', () => ({
  getBranchStockSummaryAction: async () => ({ hasError: false, message: 'ok', payload: { totalUnits: 0 } }),
}));
mock.module('@/features/stores/actions/get-branch-has-open-orders.action', () => ({
  getBranchHasOpenOrdersAction: async () => ({ hasError: false, message: 'ok', payload: answers.hasOpenOrders }),
}));
mock.module('@/features/stores/actions/get-branch-cash-blockers.action', () => ({
  getBranchCashBlockersAction: async () => ({ message: 'ok', ...answers.blockers }),
}));
mock.module('@/features/stores/actions/delete-branch.action', () => ({
  deleteBranchAction: async () => ({ hasError: false, message: 'ok', payload: null }),
}));
mock.module('@/features/stores/actions/transfer-main-and-delete-branch.action', () => ({
  transferMainAndDeleteBranchAction: async () => ({ hasError: false, message: 'ok', payload: null }),
}));

const { DeleteBranchDialog } = await import('@/features/stores/components/delete-branch-dialog');

beforeEach(() => {
  answers = { branches: TWO_BRANCHES, hasOpenOrders: false, blockers: { hasError: false, payload: NO_BLOCKERS } };
});

afterEach(cleanup);

function renderDialog() {
  return render(
    <DeleteBranchDialog
      branchId={BRANCH_ID}
      storeId="store-1"
      branchName="Norte"
      subdomain="tienda"
      open
      onOpenChange={() => {}}
    />,
  );
}

/** The cash blocker messages on screen, in document order. */
function cashBlockerTextsOnScreen(): string[] {
  const texts = [flow.cashBlockerOpenShifts, flow.cashBlockerCash, flow.cashBlockerSupplierPayments];
  const found = texts
    .map((text) => ({ text, node: screen.queryByText(text) }))
    .filter((entry): entry is { text: string; node: HTMLElement } => entry.node !== null);
  found.sort((a, b) => (a.node.compareDocumentPosition(b.node) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  return found.map((entry) => entry.text);
}

describe('BRANCH_CASH_BLOCKER_ITEMS', () => {
  it('lists open shifts, cash, then supplier payments, with their message keys', () => {
    expect(BRANCH_CASH_BLOCKER_ITEMS).toEqual([
      { key: 'hasOpenShifts', messageKey: 'cashBlockerOpenShifts' },
      { key: 'hasCashInRegisters', messageKey: 'cashBlockerCash' },
      { key: 'hasPendingSupplierPayments', messageKey: 'cashBlockerSupplierPayments' },
    ]);
  });
});

describe('DeleteBranchDialog: paso hasCashBlockers', () => {
  it('con los tres bloqueos: título, explicación y los tres avisos en el orden turnos → efectivo → pagos a proveedor', async () => {
    answers.blockers.payload = { hasOpenShifts: true, hasCashInRegisters: true, hasPendingSupplierPayments: true };

    renderDialog();

    await waitFor(() => expect(screen.getByText(flow.cashBlockersTitle)).toBeTruthy());
    expect(screen.getByText(flow.cashBlockersDescription)).toBeTruthy();
    expect(cashBlockerTextsOnScreen()).toEqual([flow.cashBlockerOpenShifts, flow.cashBlockerCash, flow.cashBlockerSupplierPayments]);
  });

  it('solo efectivo: muestra solo ese aviso, con cómo resolverlo ("Retirar efectivo")', async () => {
    answers.blockers.payload = { ...NO_BLOCKERS, hasCashInRegisters: true };

    renderDialog();

    await waitFor(() => expect(screen.getByText(flow.cashBlockersTitle)).toBeTruthy());
    expect(cashBlockerTextsOnScreen()).toEqual([flow.cashBlockerCash]);
    expect(flow.cashBlockerCash).toContain('Retirar efectivo');
  });

  it('solo turnos abiertos: solo ese aviso', async () => {
    answers.blockers.payload = { ...NO_BLOCKERS, hasOpenShifts: true };

    renderDialog();

    await waitFor(() => expect(screen.getByText(flow.cashBlockersTitle)).toBeTruthy());
    expect(cashBlockerTextsOnScreen()).toEqual([flow.cashBlockerOpenShifts]);
  });

  it('turnos y pagos a proveedor (sin efectivo): salta el del medio y conserva el orden', async () => {
    answers.blockers.payload = { hasOpenShifts: true, hasCashInRegisters: false, hasPendingSupplierPayments: true };

    renderDialog();

    await waitFor(() => expect(screen.getByText(flow.cashBlockersTitle)).toBeTruthy());
    expect(cashBlockerTextsOnScreen()).toEqual([flow.cashBlockerOpenShifts, flow.cashBlockerSupplierPayments]);
  });

  it('solo ofrece "Cerrar": no hay confirmar ni campo para escribir el nombre de la sucursal', async () => {
    answers.blockers.payload = { ...NO_BLOCKERS, hasOpenShifts: true };

    renderDialog();

    await waitFor(() => expect(screen.getByText(flow.cashBlockersTitle)).toBeTruthy());
    expect(screen.getByRole('button', { name: flow.close })).toBeTruthy();
    expect(screen.queryByRole('button', { name: flow.confirmDelete })).toBeNull();
    expect(screen.queryByPlaceholderText(flow.confirmPlaceholder)).toBeNull();
  });

  it('sin bloqueos: sigue con el flujo normal (advertencia), sin el paso de cajas', async () => {
    renderDialog();

    await waitFor(() => expect(screen.getByText(flow.warningTitle)).toBeTruthy());
    expect(screen.queryByText(flow.cashBlockersTitle)).toBeNull();
  });

  it('la sucursal principal con bloqueos: el paso de cajas va ANTES de elegir la nueva principal', async () => {
    answers.branches = [
      { id: BRANCH_ID, name: 'Norte', isMain: true },
      { id: 'branch-2', name: 'Sur', isMain: false },
    ];
    answers.blockers.payload = { ...NO_BLOCKERS, hasPendingSupplierPayments: true };

    renderDialog();

    await waitFor(() => expect(screen.getByText(flow.cashBlockersTitle)).toBeTruthy());
    expect(screen.queryByText(flow.chooseMainTitle)).toBeNull();
    expect(cashBlockerTextsOnScreen()).toEqual([flow.cashBlockerSupplierPayments]);
  });

  it('con pedidos en curso gana el aviso de pedidos (primero lo que ya había)', async () => {
    answers.hasOpenOrders = true;
    answers.blockers.payload = { hasOpenShifts: true, hasCashInRegisters: true, hasPendingSupplierPayments: true };

    renderDialog();

    await waitFor(() => expect(screen.getByText(flow.hasOpenOrdersTitle)).toBeTruthy());
    expect(screen.queryByText(flow.cashBlockersTitle)).toBeNull();
  });

  it('con una sola sucursal gana "no se puede borrar" (la última)', async () => {
    answers.branches = [{ id: BRANCH_ID, name: 'Norte', isMain: true }];
    answers.blockers.payload = { ...NO_BLOCKERS, hasOpenShifts: true };

    renderDialog();

    await waitFor(() => expect(screen.getByText(flow.lastBranchTitle)).toBeTruthy());
    expect(screen.queryByText(flow.cashBlockersTitle)).toBeNull();
  });

  it('si el aviso no se pudo cargar (sin payload): el flujo sigue y el servicio rechaza al confirmar', async () => {
    answers.blockers = { hasError: true, payload: null };

    renderDialog();

    await waitFor(() => expect(screen.getByText(flow.warningTitle)).toBeTruthy());
    expect(screen.queryByText(flow.cashBlockersTitle)).toBeNull();
  });
});
