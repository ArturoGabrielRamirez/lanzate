/**
 * BranchSetupChecklist: `part` and `statuses` (first-time guidance, stage 5 round 2)
 *
 * The Operations home draws the checklist twice (payment warnings under the first product card,
 * setup cards in the grid) from ONE read. `part` picks what is drawn (all / setup / payment) and
 * `statuses`, when passed, replaces the call to the action.
 *
 * Real: the async server component (awaited and rendered), the global Item, the shell and the group.
 * Replaced: the data action (a spy), `next-intl/server` (built with the real es messages via
 * createTranslator, as `getTranslations` would), and the two leaf buttons that open forms.
 */

import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { createTranslator } from 'next-intl';

import { render } from '@/__tests__/helpers/render-with-intl';
import type { BranchSetupStatus } from '@/features/stores/types/branch-setup.types';
import messages from '@/messages/es.json';


// The shell reads the bare `localStorage` global, which happy-dom only exposes on window
if (typeof localStorage === 'undefined') Object.defineProperty(globalThis, 'localStorage', { value: window.localStorage, configurable: true });

mock.module('next-intl/server', () => ({
  getTranslations: async (namespace: string) =>
    createTranslator({ locale: 'es', messages, namespace: namespace as never }),
}));

type ActionResult = { hasError: boolean; payload?: BranchSetupStatus[] };
let actionResult: ActionResult = { hasError: false, payload: [] };
const getBranchesSetupStatusAction = mock((_storeId: string) => Promise.resolve(actionResult));
mock.module('@/features/stores/actions/get-branches-setup-status.action', () => ({ getBranchesSetupStatusAction }));
mock.module('@/features/stores/components/branch-edit-button', () => ({ BranchEditButton: () => <button type="button">edit-branch</button> }));
mock.module('@/features/stores/components/edit-store-images-button', () => ({ EditStoreImagesButton: () => <button type="button">edit-images</button> }));

const { BranchSetupChecklist } = await import('@/features/stores/components/branch-setup-checklist');

const t = messages.store.branchSetup;

const status = (overrides: Partial<BranchSetupStatus> = {}): BranchSetupStatus => ({
  branchId: 'b1',
  branchName: 'Centro',
  isMain: false,
  storeId: 'store-1',
  hasAddress: false,
  hasOpeningHours: false,
  hasContact: false,
  hasImages: true,
  hasPaymentMethods: false,
  logoUrl: null,
  coverImage: null,
  ...overrides,
});

const paymentLabel = (name: string) => t.paymentWarning.labelNamed.replace('{name}', name);
const setupTitle = (name: string) => t.titleNamed.replace('{name}', name);

async function draw(props: { part?: 'all' | 'setup' | 'payment'; statuses?: BranchSetupStatus[] }) {
  const element = await BranchSetupChecklist({ storeId: 'store-1', ...props });
  return render(<>{element}</>);
}

beforeEach(() => {
  getBranchesSetupStatusAction.mockClear();
  actionResult = { hasError: false, payload: [status()] };
  window.localStorage.clear();
});
afterEach(cleanup);

describe('BranchSetupChecklist part', () => {
  it('default (all): setup card and payment warning, and it reads the statuses with the action once', async () => {
    await draw({});
    expect(screen.getByText(setupTitle('Centro'))).toBeTruthy();
    expect(screen.getByText(paymentLabel('Centro'))).toBeTruthy();
    expect(getBranchesSetupStatusAction).toHaveBeenCalledTimes(1);
    expect(getBranchesSetupStatusAction.mock.calls[0][0]).toBe('store-1');
  });

  it('part="setup" draws the setup card and not the payment warning', async () => {
    await draw({ part: 'setup', statuses: [status()] });
    expect(screen.getByText(setupTitle('Centro'))).toBeTruthy();
    expect(screen.queryByText(paymentLabel('Centro'))).toBeNull();
    // The setup card is the dismissible one (control: the button exists here)
    expect(screen.getAllByRole('button', { name: t.dismiss }).length).toBeGreaterThan(0);
  });

  it('part="payment" draws only the payment warning, no setup card', async () => {
    await draw({ part: 'payment', statuses: [status()] });
    expect(screen.getByText(paymentLabel('Centro'))).toBeTruthy();
    expect(screen.queryByText(setupTitle('Centro'))).toBeNull();
    expect(screen.queryByText(t.items.contact.label)).toBeNull();
  });

  it('part="payment" with a branch that has payment methods (but an incomplete setup) draws nothing', async () => {
    const { container } = await draw({ part: 'payment', statuses: [status({ hasPaymentMethods: true })] });
    expect(container.textContent).toBe('');
  });

  it('part="setup" with a complete setup but no payment methods draws nothing', async () => {
    const { container } = await draw({
      part: 'setup',
      statuses: [status({ hasAddress: true, hasOpeningHours: true, hasContact: true, hasPaymentMethods: false })],
    });
    expect(container.textContent).toBe('');
  });

  it('part="payment" draws one warning per branch lacking methods, none for the others', async () => {
    await draw({
      part: 'payment',
      statuses: [status({ branchId: 'b1', branchName: 'Centro' }), status({ branchId: 'b2', branchName: 'Norte', hasPaymentMethods: true }), status({ branchId: 'b3', branchName: 'Sur' })],
    });
    expect(screen.getByText(paymentLabel('Centro'))).toBeTruthy();
    expect(screen.getByText(paymentLabel('Sur'))).toBeTruthy();
    expect(screen.queryByText(paymentLabel('Norte'))).toBeNull();
  });

  it('the payment warning has no dismiss button (it is never dismissible)', async () => {
    await draw({ part: 'payment', statuses: [status()] });
    expect(screen.getByText(paymentLabel('Centro'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.dismiss })).toBeNull();
  });
});

describe('BranchSetupChecklist statuses', () => {
  it('with statuses it does not call the action', async () => {
    await draw({ statuses: [status()] });
    expect(getBranchesSetupStatusAction).not.toHaveBeenCalled();
    expect(screen.getByText(paymentLabel('Centro'))).toBeTruthy();
  });

  it('with an empty array of statuses it draws nothing and still does not call the action', async () => {
    const { container } = await draw({ statuses: [] });
    expect(container.textContent).toBe('');
    expect(getBranchesSetupStatusAction).not.toHaveBeenCalled();
  });

  it('without statuses and an action error it draws nothing', async () => {
    actionResult = { hasError: true };
    const { container } = await draw({});
    expect(container.textContent).toBe('');
    expect(getBranchesSetupStatusAction).toHaveBeenCalledTimes(1);
  });

  it('without statuses and no payload it draws nothing', async () => {
    actionResult = { hasError: false };
    const { container } = await draw({ part: 'payment' });
    expect(container.textContent).toBe('');
  });
});
