/**
 * Stale shifts card on the owner's home (cash registers stage 15, spec §4.13, S11)
 *
 * `StaleShiftsHomeCard` wraps `StaleShiftsCard` plus the close dialog the home
 * has no screen state for:
 * - no stale shifts: renders nothing;
 * - each stale shift with register, branch and cashier, and the detail link;
 * - "Cerrar turno" opens the foreign close for that shift;
 * - after the dialog closes, the route is refreshed (the card updates).
 *
 * And the owner's home page (`operations/(home)/page.tsx`):
 * - with the release flag off for the store, it does not even query the shifts
 *   and shows no card;
 * - with the flag on, it queries with the store id and the 24 h threshold and
 *   hands the shifts to the card;
 * - an employee (the store detail fails) is redirected, before any shift query.
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import type { StaleCashShiftRow } from '@/features/cash-registers/types/cash-registers.types';
import messages from '@/messages/es.json';

const tStale = messages.store.cashRegisters.staleShifts;

// The foreign close dialog stays on its "loading" step: what the close does is covered by
// close-foreign-cash-shift-dialog.test.tsx, here only that the right shift is asked for.
const getCashShiftForCloseAction = mock((shiftId: string) => {
  void shiftId;
  return new Promise<never>(() => {});
});
mock.module('@/features/cash-registers/actions/get-cash-shift-for-close.action', () => ({ getCashShiftForCloseAction }));

const STALE: StaleCashShiftRow[] = [
  { id: 'stale-1', registerName: 'Caja 3', branchName: 'Norte', cashierName: 'Beto', openedAt: new Date('2026-11-10T12:00:00Z') },
  { id: 'stale-2', registerName: 'Caja 4', branchName: 'Norte', cashierName: null, openedAt: new Date('2026-11-11T12:00:00Z') },
];

afterEach(() => {
  cleanup();
  getCashShiftForCloseAction.mockClear();
});

async function renderCard(shifts: StaleCashShiftRow[]) {
  const { StaleShiftsHomeCard } = await import('@/features/cash-registers/components/admin/stale-shifts-home-card');
  return render(<StaleShiftsHomeCard shifts={shifts} storeId="store-1" subdomain="tienda" />);
}

describe('StaleShiftsHomeCard', () => {
  it('renders nothing when there are no stale shifts', async () => {
    const view = await renderCard([]);
    expect(view.container.innerHTML).toBe('');
  });

  it('lists each stale shift with register, branch and cashier (or "sin nombre")', async () => {
    const view = await renderCard(STALE);

    expect(view.getByText(tStale.title)).toBeTruthy();
    expect(view.getByText('Caja 3 · Norte')).toBeTruthy();
    expect(view.getByText('Caja 4 · Norte')).toBeTruthy();
    expect(view.getByText(/^Beto · desde/)).toBeTruthy();
    expect(view.getByText(new RegExp(`^${tStale.unknownCashier} · desde`))).toBeTruthy();
  });

  it('each shift links to its detail', async () => {
    const view = await renderCard(STALE);
    const links = view.getAllByRole('link') as HTMLAnchorElement[];
    expect(links.map((link) => link.getAttribute('href'))).toEqual(
      expect.arrayContaining([expect.stringMatching(/\/stores\/tienda\/operations\/cash-registers\/shifts\/stale-1$/)]),
    );
  });

  it('"Cerrar turno" opens the foreign close for that shift', async () => {
    const view = await renderCard(STALE);
    fireEvent.click(view.getByRole('button', { name: 'Cerrar el turno de Caja 4' }));

    await waitFor(() => expect(view.getByText(messages.store.cashRegisters.closeShiftDialog.loading)).toBeTruthy());
    expect(getCashShiftForCloseAction).toHaveBeenCalledWith('stale-2');
  });
});

// ---------------------------------------------------------------------------
// The owner's home page
// ---------------------------------------------------------------------------

const IN_FLAG = CASH_REGISTERS_PREVIEW_STORE_IDS[0];

let storeId = 'store-outside-the-flag';
let detailFails = false;
const getStoreDetailAction = mock(async (subdomain: string) => {
  void subdomain;
  if (detailFails) return { hasError: true, message: 'no access', payload: null };
  return {
    hasError: false,
    message: '',
    payload: { store: { id: storeId }, productCount: 1, branchCount: 1, runningEventsCount: 0, expiryAlertCount: 0 },
  };
});
mock.module('@/features/stores/actions/get-store-detail.action', () => ({ getStoreDetailAction }));

const listStaleCashShiftsData = mock(async (store: string, staleAfterMs: number) => {
  void store;
  void staleAfterMs;
  return STALE;
});
mock.module('@/features/cash-registers/data/list-stale-cash-shifts.data', () => ({ listStaleCashShiftsData }));

mock.module('@/features/marketplace/data/get-store-mp-connection.data', () => ({ getStoreMpConnectionData: mock(async () => null) }));
mock.module('@/features/onboarding/components/operations-onboarding-auto-start', () => ({ OperationsOnboardingAutoStart: () => null }));
mock.module('@/features/stores/components/admin-panel-section', () => ({ AdminPanelSection: () => null }));
mock.module('@/features/stores/components/branch-setup-checklist', () => ({ BranchSetupChecklist: () => null }));

/** The element tree the page returns, flattened to the component functions and props it contains. */
function findElements(node: unknown, found: { type: unknown; props: Record<string, unknown> }[] = []) {
  if (!node || typeof node !== 'object') return found;
  const element = node as { type?: unknown; props?: Record<string, unknown> };
  if (element.type !== undefined && element.props) {
    found.push({ type: element.type, props: element.props });
    const children = element.props.children;
    for (const child of Array.isArray(children) ? children : [children]) findElements(child, found);
  }
  return found;
}

async function runPage() {
  const { default: OperationsPage } = await import('@/app/[locale]/(private)/stores/[subdomain]/operations/(home)/page');
  const { StaleShiftsHomeCard } = await import('@/features/cash-registers/components/admin/stale-shifts-home-card');
  const tree = await OperationsPage({ params: Promise.resolve({ subdomain: 'tienda', locale: 'es' }) } as never);
  const card = findElements(tree).find((element) => element.type === StaleShiftsHomeCard);
  return { card };
}

describe('the owner\'s home page', () => {
  beforeEach(() => {
    detailFails = false;
    getStoreDetailAction.mockClear();
    listStaleCashShiftsData.mockClear();
  });

  it('a store outside the release flag: no query for stale shifts, and the card gets none', async () => {
    storeId = 'store-outside-the-flag';
    const { card } = await runPage();

    expect(listStaleCashShiftsData).not.toHaveBeenCalled();
    expect(card?.props.shifts).toEqual([]);
  });

  it('a store inside the flag: queries with its id and 24 h, and hands the shifts to the card', async () => {
    storeId = IN_FLAG;
    const { card } = await runPage();

    expect(listStaleCashShiftsData).toHaveBeenCalledTimes(1);
    expect(listStaleCashShiftsData).toHaveBeenCalledWith(IN_FLAG, 24 * 60 * 60 * 1000);
    expect(card?.props).toMatchObject({ shifts: STALE, storeId: IN_FLAG, subdomain: 'tienda' });
  });

  it('an employee (the store detail fails) is sent to branches, without querying shifts', async () => {
    storeId = IN_FLAG;
    detailFails = true;

    // Next's real redirect() throws an error whose digest carries the target
    let digest = '';
    try {
      await runPage();
    } catch (error) {
      digest = String((error as { digest?: unknown }).digest ?? '');
    }

    expect(digest).toContain('NEXT_REDIRECT');
    expect(digest).toContain('/es/stores/tienda/operations/branches');
    expect(listStaleCashShiftsData).not.toHaveBeenCalled();
  });
});
