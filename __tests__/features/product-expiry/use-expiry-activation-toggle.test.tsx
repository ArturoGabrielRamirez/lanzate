/**
 * Toggle "Controlar vencimiento" of the product detail, stage 5a (permission matrix and offline)
 *
 * The switch no longer calls updateProductAction first: it asks the preview and `useExpiryActivation` decides.
 * Matrix (user x situation), where "wizard" = cards, "notice" = wizard in notice mode:
 *
 *                       no gaps        declarable gaps    blocking / tooManyGaps   already tracking
 *   owner / both        direct         wizard             notice                   refresh
 *   only update         direct         noPermission       notice                   refresh
 *   only manage stock   noPermission   noPermission       notice                   refresh
 *
 * The permissions come in the preview (canActivateDirect = can_update_products, canDeclareLots =
 * can_manage_stock); the owner has both. A user with neither gets the action's own refusal as a toast.
 * Also: the switch is never turned on by hand, closing the wizard leaves it off, turning off goes straight to
 * updateProductAction, and a rejected action (no connection) shows the generic toast without breaking the screen.
 *
 * Every action is mocked (preview, activation with lots, updateProductAction): nothing reaches the database.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { Component } from 'react';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import type { ExpiryActivationPreview, StockLotGapRow } from '@/features/product-expiry/types';
import messages from '@/messages/es.json';

import type { ReactNode } from 'react';

const TODAY = '2026-12-01';
const activationTexts = messages.store.productExpiry.activation;
const ACTION_FAILED_TEXT = messages.errors.productExpiry.actionFailed;
const NO_PERMISSION_TEXT = activationTexts.noPermission;
const TRACKING_ENABLED_TEXT = messages.success.productExpiry.expiryTrackingEnabled;

const refresh = mock(() => {});
const toastError = mock((_message: string) => {});
const toastSuccess = mock((_message: string) => {});
const toastInfo = mock((_message: string) => {});
const previewAction = mock(async (_subdomain: string, _productId: string): Promise<unknown> => ({}));
const activateAction = mock(async (_subdomain: string, _input: unknown): Promise<unknown> => ({
  hasError: false,
  message: '',
  payload: { lotsCreated: 2 },
}));
const updateProductAction = mock(async (_productId: string, _input: unknown): Promise<unknown> => ({}));

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }));
const actualNavigation = await import('next/navigation');
mock.module('next/navigation', () => ({
  ...actualNavigation,
  useRouter: () => ({ refresh, push: () => {}, replace: () => {}, back: () => {}, forward: () => {}, prefetch: () => {} }),
}));
mock.module('sonner', () => ({
  toast: { error: toastError, success: toastSuccess, info: toastInfo, warning: () => {}, promise: () => {} },
}));
mock.module('@/features/products/actions/update-product.action', () => ({
  updateProductAction: (productId: string, input: unknown) => updateProductAction(productId, input),
}));
mock.module('@/features/product-expiry/actions', () =>
  mockBarrelExports('features/product-expiry/actions/index.ts', {
    getExpiryActivationPreviewAction: previewAction,
    activateExpiryWithLotsAction: activateAction,
  }),
);

const { ProductExpiryToggle } = await import('@/features/products/components/admin-detail/product-expiry-toggle');

function gap(overrides: Partial<StockLotGapRow> = {}): StockLotGapRow {
  return {
    productId: 'p1',
    variantId: 'v1',
    branchId: 'b1',
    branchName: 'Principal',
    variantLabel: 'Chica',
    stock: 5,
    lots: 0,
    ...overrides,
  };
}

const GAP_A = gap();
const GAP_B = gap({ variantId: 'v2', variantLabel: 'Grande', stock: 10 });
const BLOCKING = { ...gap({ stock: -1 }), cause: 'STOCK_NOT_POSITIVE' as const };

type Permissions = Pick<ExpiryActivationPreview, 'canActivateDirect' | 'canDeclareLots'>;
const OWNER: Permissions = { canActivateDirect: true, canDeclareLots: true };
const BOTH: Permissions = { canActivateDirect: true, canDeclareLots: true };
const ONLY_UPDATE: Permissions = { canActivateDirect: true, canDeclareLots: false };
const ONLY_STOCK: Permissions = { canActivateDirect: false, canDeclareLots: true };

function makePreview(overrides: Partial<ExpiryActivationPreview> = {}): ExpiryActivationPreview {
  return {
    alreadyTracking: false,
    gaps: [],
    blockingGaps: [],
    tooManyGaps: false,
    openOrders: null,
    ...OWNER,
    today: TODAY,
    ...overrides,
  };
}

function answer(preview: ExpiryActivationPreview) {
  previewAction.mockImplementation(async () => ({ hasError: false, message: '', payload: preview }));
}

/** Catches what React would send to the error boundary of the route (the screen breaking). */
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <div data-testid="error-boundary">broken</div> : this.props.children;
  }
}

function renderToggle(initialTracksExpiry = false) {
  return render(
    <Boundary>
      <ProductExpiryToggle
        productId="p1"
        subdomain="shop"
        initialTracksExpiry={initialTracksExpiry}
        initialExpiryAlertDaysOverride={null}
      />
    </Boundary>,
  );
}

// hidden: while the wizard is open Radix hides the rest of the page from the accessibility tree
const toggleSwitch = () => screen.getAllByRole('switch', { hidden: true })[0] as HTMLButtonElement;
const isOn = () => toggleSwitch().getAttribute('aria-checked') === 'true';
const cards = () => screen.queryAllByTestId('expiry-activation-gap-card');
const dateInputs = () => screen.getAllByLabelText('Fecha de vencimiento') as HTMLInputElement[];
const noticeHeading = () => screen.queryByRole('heading', { name: activationTexts.blockedTitle });

async function clickSwitchAndSettle() {
  fireEvent.click(toggleSwitch());
  await waitFor(() => expect(previewAction).toHaveBeenCalled());
  // Let the transition finish (the switch is disabled while it runs)
  await waitFor(() => expect(toggleSwitch().disabled).toBe(false));
}

beforeEach(() => {
  for (const fn of [refresh, toastError, toastSuccess, toastInfo, previewAction, activateAction, updateProductAction]) {
    fn.mockClear();
  }
  updateProductAction.mockImplementation(async () => ({ hasError: false, message: 'ok', payload: null }));
  activateAction.mockImplementation(async () => ({ hasError: false, message: '', payload: { lotsCreated: 2 } }));
  answer(makePreview());
});
afterEach(cleanup);

describe('ProductExpiryToggle: no gaps (nothing to load as lots)', () => {
  for (const [name, permissions] of [
    ['owner', OWNER],
    ['both permissions', BOTH],
    ['only can_update_products', ONLY_UPDATE],
  ] as const) {
    it(`${name}: activates directly with tracksExpiry true, one toast, one refresh, switch on`, async () => {
      answer(makePreview(permissions));
      renderToggle();

      fireEvent.click(toggleSwitch());

      await waitFor(() => expect(isOn()).toBe(true));
      expect(previewAction).toHaveBeenCalledWith('shop', 'p1');
      expect(updateProductAction).toHaveBeenCalledTimes(1);
      expect(updateProductAction).toHaveBeenCalledWith('p1', { basicInfo: { tracksExpiry: true } });
      expect(toastSuccess).toHaveBeenCalledTimes(1);
      expect(toastSuccess.mock.calls[0][0]).toBe(TRACKING_ENABLED_TEXT);
      expect(refresh).toHaveBeenCalledTimes(1);
      expect(toastError).not.toHaveBeenCalled();
      expect(cards()).toHaveLength(0);
      // The alert-days row appears once tracking is on
      expect(screen.getAllByText(messages.store.productExpiry.expiryAlertDaysOverride.label).length).toBeGreaterThan(0);
    });
  }

  it('only can_manage_stock: toast noPermission, nothing activated, switch stays off', async () => {
    answer(makePreview(ONLY_STOCK));
    renderToggle();

    await clickSwitchAndSettle();

    expect(toastError).toHaveBeenCalledTimes(1);
    expect(toastError.mock.calls[0][0]).toBe(NO_PERMISSION_TEXT);
    expect(updateProductAction).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(isOn()).toBe(false);
  });
});

describe('ProductExpiryToggle: declarable gaps (stock without lots)', () => {
  for (const [name, permissions] of [
    ['owner', OWNER],
    ['both permissions', BOTH],
  ] as const) {
    it(`${name}: opens the wizard with one card per gap; nothing is activated and the switch stays off`, async () => {
      answer(makePreview({ ...permissions, gaps: [GAP_A, GAP_B] }));
      renderToggle();

      await clickSwitchAndSettle();

      await waitFor(() => expect(cards()).toHaveLength(2));
      expect(updateProductAction).not.toHaveBeenCalled();
      expect(toastSuccess).not.toHaveBeenCalled();
      expect(toastError).not.toHaveBeenCalled();
      expect(refresh).not.toHaveBeenCalled();
      expect(isOn()).toBe(false);
    });
  }

  for (const [name, permissions] of [
    ['only can_update_products', ONLY_UPDATE],
    ['only can_manage_stock', ONLY_STOCK],
  ] as const) {
    it(`${name}: toast noPermission, no wizard, nothing activated, switch off`, async () => {
      answer(makePreview({ ...permissions, gaps: [GAP_A, GAP_B] }));
      renderToggle();

      await clickSwitchAndSettle();

      expect(toastError).toHaveBeenCalledTimes(1);
      expect(toastError.mock.calls[0][0]).toBe(NO_PERMISSION_TEXT);
      expect(cards()).toHaveLength(0);
      expect(updateProductAction).not.toHaveBeenCalled();
      expect(isOn()).toBe(false);
    });
  }
});

describe('ProductExpiryToggle: blocking gaps and too many gaps (notice mode)', () => {
  for (const [name, permissions] of [
    ['owner', OWNER],
    ['both permissions', BOTH],
    ['only can_update_products', ONLY_UPDATE],
    ['only can_manage_stock', ONLY_STOCK],
  ] as const) {
    it(`${name}: blocking gaps open the notice (no cards, no activation)`, async () => {
      answer(makePreview({ ...permissions, blockingGaps: [BLOCKING] }));
      renderToggle();

      await clickSwitchAndSettle();

      await waitFor(() => expect(noticeHeading()).not.toBeNull());
      expect(cards()).toHaveLength(0);
      expect(updateProductAction).not.toHaveBeenCalled();
      expect(toastError).not.toHaveBeenCalled();
      expect(isOn()).toBe(false);
    });

    it(`${name}: tooManyGaps (both lists empty) opens the notice and does NOT activate directly`, async () => {
      answer(makePreview({ ...permissions, gaps: [], blockingGaps: [], tooManyGaps: true }));
      renderToggle();

      await clickSwitchAndSettle();

      await waitFor(() => expect(noticeHeading()).not.toBeNull());
      expect(screen.getByRole('status').textContent).toBe(activationTexts.tooManyGaps);
      expect(updateProductAction).not.toHaveBeenCalled();
      expect(toastSuccess).not.toHaveBeenCalled();
      expect(isOn()).toBe(false);
    });
  }
});

describe('ProductExpiryToggle: already tracking (another tab did it)', () => {
  for (const [name, permissions] of [
    ['owner', OWNER],
    ['only can_update_products', ONLY_UPDATE],
    ['only can_manage_stock', ONLY_STOCK],
  ] as const) {
    it(`${name}: only refreshes (no activation, no toast, no wizard)`, async () => {
      answer(makePreview({ ...permissions, alreadyTracking: true }));
      renderToggle();

      await clickSwitchAndSettle();

      expect(refresh).toHaveBeenCalledTimes(1);
      expect(updateProductAction).not.toHaveBeenCalled();
      expect(toastError).not.toHaveBeenCalled();
      expect(toastSuccess).not.toHaveBeenCalled();
      expect(cards()).toHaveLength(0);
      expect(noticeHeading()).toBeNull();
    });
  }

  it('the switch follows the refreshed prop (route refreshed with tracksExpiry = true)', async () => {
    const view = renderToggle(false);
    expect(isOn()).toBe(false);

    view.rerender(
      <Boundary>
        <ProductExpiryToggle productId="p1" subdomain="shop" initialTracksExpiry initialExpiryAlertDaysOverride={null} />
      </Boundary>,
    );

    await waitFor(() => expect(isOn()).toBe(true));
  });
});

describe('ProductExpiryToggle: no permission at all', () => {
  it('the preview action refuses: the toast shows the translated reason, nothing else happens', async () => {
    previewAction.mockImplementation(async () => ({
      hasError: true,
      message: 'errors.store.noPermission',
      payload: null,
    }));
    renderToggle();

    await clickSwitchAndSettle();

    expect(toastError).toHaveBeenCalledTimes(1);
    expect(toastError.mock.calls[0][0]).toBe(messages.errors.store.noPermission);
    expect(updateProductAction).not.toHaveBeenCalled();
    expect(cards()).toHaveLength(0);
    expect(isOn()).toBe(false);
  });
});

describe('ProductExpiryToggle: the wizard path', () => {
  async function openWizard() {
    answer(makePreview({ gaps: [GAP_A, GAP_B] }));
    renderToggle();
    fireEvent.click(toggleSwitch());
    await waitFor(() => expect(cards()).toHaveLength(2));
  }

  it('the switch is not turned on by hand while the wizard is open', async () => {
    await openWizard();

    expect(isOn()).toBe(false);
  });

  it('cancelling the wizard leaves the switch off and activates nothing', async () => {
    await openWizard();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(cards()).toHaveLength(0));
    expect(isOn()).toBe(false);
    expect(activateAction).not.toHaveBeenCalled();
    expect(updateProductAction).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('confirming turns it on once: a single toast and a single refresh (the wizard does them, not the hook)', async () => {
    await openWizard();
    fireEvent.change(dateInputs()[0], { target: { value: '2026-12-10' } });
    fireEvent.change(dateInputs()[1], { target: { value: '2026-12-20' } });

    fireEvent.click(screen.getByRole('button', { name: 'Activar y crear 2 lotes' }));

    await waitFor(() => expect(isOn()).toBe(true));
    expect(activateAction).toHaveBeenCalledTimes(1);
    expect(updateProductAction).not.toHaveBeenCalled();
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    expect(toastSuccess.mock.calls[0][0]).toBe('Control de vencimientos activado. Se crearon 2 lotes.');
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('a server refusal inside the wizard keeps the switch off and the wizard open', async () => {
    activateAction.mockImplementation(async () => ({
      hasError: true,
      message: 'errors.productExpiry.initialLotsSumMismatch',
      messageValues: { expected: 5, received: 4 },
      payload: null,
    }));
    await openWizard();
    fireEvent.change(dateInputs()[0], { target: { value: '2026-12-10' } });
    fireEvent.change(dateInputs()[1], { target: { value: '2026-12-20' } });

    fireEvent.click(screen.getByRole('button', { name: 'Activar y crear 2 lotes' }));

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(isOn()).toBe(false);
    expect(cards()).toHaveLength(2);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('each time the switch is tried it asks a new preview and the wizard starts empty', async () => {
    await openWizard();
    fireEvent.change(dateInputs()[0], { target: { value: '2026-12-10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    fireEvent.click(await screen.findByRole('button', { name: activationTexts.discardConfirm }));
    await waitFor(() => expect(cards()).toHaveLength(0));
    answer(makePreview({ gaps: [gap({ stock: 3 })] }));

    fireEvent.click(toggleSwitch());

    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(previewAction).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Sin lote: 3')).toBeDefined();
    expect(dateInputs().map((input) => input.value)).toEqual(['']);
  });

  it('while the preview is loading the switch is disabled and a second click does not ask again', async () => {
    let finish: (value: unknown) => void = () => {};
    previewAction.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    renderToggle();

    fireEvent.click(toggleSwitch());
    await waitFor(() => expect(toggleSwitch().disabled).toBe(true));
    fireEvent.click(toggleSwitch());
    expect(previewAction).toHaveBeenCalledTimes(1);

    finish({ hasError: false, message: '', payload: makePreview({ gaps: [GAP_A] }) });
    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(previewAction).toHaveBeenCalledTimes(1);
  });
});

describe('ProductExpiryToggle: retry when stock appeared meanwhile', () => {
  const untracked = { hasError: true, message: 'errors.productExpiry.productHasUntrackedStock', payload: null };

  it('asks the preview again once and, if it now has gaps, opens the wizard without any error toast', async () => {
    previewAction
      .mockImplementationOnce(async () => ({ hasError: false, message: '', payload: makePreview() }))
      .mockImplementation(async () => ({ hasError: false, message: '', payload: makePreview({ gaps: [GAP_A] }) }));
    updateProductAction.mockImplementation(async () => untracked);
    renderToggle();

    fireEvent.click(toggleSwitch());

    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(previewAction).toHaveBeenCalledTimes(2);
    expect(updateProductAction).toHaveBeenCalledTimes(1);
    expect(toastError).not.toHaveBeenCalled();
    expect(isOn()).toBe(false);
  });

  it('does not loop: the second refusal shows the reason once and stops (two previews, two attempts)', async () => {
    updateProductAction.mockImplementation(async () => untracked);
    renderToggle();

    await clickSwitchAndSettle();

    expect(previewAction).toHaveBeenCalledTimes(2);
    expect(updateProductAction).toHaveBeenCalledTimes(2);
    expect(toastError).toHaveBeenCalledTimes(1);
    expect(toastError.mock.calls[0][0]).toBe(messages.errors.productExpiry.productHasUntrackedStock);
    expect(isOn()).toBe(false);
  });
});

describe('ProductExpiryToggle: turning tracking off', () => {
  it('goes straight to updateProductAction (no preview) and refreshes', async () => {
    renderToggle(true);
    expect(isOn()).toBe(true);

    fireEvent.click(toggleSwitch());

    await waitFor(() => expect(updateProductAction).toHaveBeenCalledWith('p1', { basicInfo: { tracksExpiry: false } }));
    expect(previewAction).not.toHaveBeenCalled();
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(isOn()).toBe(false);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('when the server refuses (active lots) it shows the real reason and the switch goes back on', async () => {
    updateProductAction.mockImplementation(async () => ({
      hasError: true,
      message: 'errors.productExpiry.productAlreadyTrackingExpiry',
      payload: null,
    }));
    renderToggle(true);

    fireEvent.click(toggleSwitch());

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toBe(messages.errors.productExpiry.productAlreadyTrackingExpiry);
    await waitFor(() => expect(isOn()).toBe(true));
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('ProductExpiryToggle: no connection (the server action rejects)', () => {
  it('the preview rejects: generic toast, refresh, switch off, onActivated never runs, the screen does not break', async () => {
    previewAction.mockImplementation(async () => {
      throw new Error('Failed to fetch');
    });
    renderToggle();

    fireEvent.click(toggleSwitch());

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toBe(ACTION_FAILED_TEXT);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(toggleSwitch().disabled).toBe(false));
    expect(isOn()).toBe(false);
    expect(screen.queryByTestId('error-boundary')).toBeNull();
    expect(updateProductAction).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('the direct activation rejects: generic toast, refresh, switch off, the screen does not break', async () => {
    updateProductAction.mockImplementation(async () => {
      throw new Error('Failed to fetch');
    });
    renderToggle();

    fireEvent.click(toggleSwitch());

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toBe(ACTION_FAILED_TEXT);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(toggleSwitch().disabled).toBe(false));
    expect(isOn()).toBe(false);
    expect(screen.queryByTestId('error-boundary')).toBeNull();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('after the failure the switch can be tried again', async () => {
    previewAction.mockImplementationOnce(async () => {
      throw new Error('Failed to fetch');
    });
    renderToggle();
    fireEvent.click(toggleSwitch());
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(toggleSwitch().disabled).toBe(false));

    fireEvent.click(toggleSwitch());

    await waitFor(() => expect(isOn()).toBe(true));
    expect(updateProductAction).toHaveBeenCalledTimes(1);
  });

  it('the wizard confirmation rejects: generic toast, wizard stays open with what was typed, switch off, can retry', async () => {
    answer(makePreview({ gaps: [GAP_A, GAP_B] }));
    activateAction.mockImplementationOnce(async () => {
      throw new Error('Failed to fetch');
    });
    renderToggle();
    fireEvent.click(toggleSwitch());
    await waitFor(() => expect(cards()).toHaveLength(2));
    fireEvent.change(dateInputs()[0], { target: { value: '2026-12-10' } });
    fireEvent.change(dateInputs()[1], { target: { value: '2026-12-20' } });

    fireEvent.click(screen.getByRole('button', { name: 'Activar y crear 2 lotes' }));

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toBe(ACTION_FAILED_TEXT);
    expect(screen.queryByTestId('error-boundary')).toBeNull();
    expect(isOn()).toBe(false);
    expect(cards()).toHaveLength(2);
    expect(dateInputs().map((input) => input.value)).toEqual(['2026-12-10', '2026-12-20']);
    await waitFor(() =>
      expect((screen.getByRole('button', { name: 'Activar y crear 2 lotes' }) as HTMLButtonElement).disabled).toBe(false),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Activar y crear 2 lotes' }));

    await waitFor(() => expect(isOn()).toBe(true));
    expect(activateAction).toHaveBeenCalledTimes(2);
    expect(toastSuccess).toHaveBeenCalledTimes(1);
  });
});

describe('ProductExpiryToggle: turning off and saving alert days without connection (stage 5a, round 3 fix)', () => {
  const rejectOnce = () =>
    updateProductAction.mockImplementationOnce(async () => {
      throw new Error('Failed to fetch');
    });

  it('turning off with the action rejected: switch back on, ONE generic toast, router.refresh, the screen does not break', async () => {
    rejectOnce();
    renderToggle(true);

    fireEvent.click(toggleSwitch());

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toBe(ACTION_FAILED_TEXT);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(toggleSwitch().disabled).toBe(false));
    expect(isOn()).toBe(true);
    expect(screen.queryByTestId('error-boundary')).toBeNull();
    expect(previewAction).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledTimes(1);
  });

  it('turning off with hasError (server refusal with a message): one toast with the real reason and NO catch refresh (no double toast)', async () => {
    updateProductAction.mockImplementation(async () => ({
      hasError: true,
      message: 'errors.productExpiry.productHasActiveBatches',
      payload: null,
    }));
    renderToggle(true);

    fireEvent.click(toggleSwitch());

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toBe(messages.errors.productExpiry.productHasActiveBatches);
    expect(toastError.mock.calls[0][0]).not.toBe(ACTION_FAILED_TEXT);
    await waitFor(() => expect(toggleSwitch().disabled).toBe(false));
    expect(isOn()).toBe(true);
    expect(refresh).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('error-boundary')).toBeNull();
  });

  it('saving the alert days with the action rejected: generic toast and router.refresh, the screen does not break', async () => {
    renderToggle(true);
    const input = document.querySelector('input:not([role="switch"])') as HTMLInputElement;
    expect(input).not.toBeNull();
    fireEvent.change(input, { target: { value: '12' } });
    rejectOnce();

    fireEvent.focusOut(input);

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toBe(ACTION_FAILED_TEXT);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(toggleSwitch().disabled).toBe(false));
    expect(screen.queryByTestId('error-boundary')).toBeNull();
    expect(isOn()).toBe(true);
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('saving the alert days with the action rejected: the field goes back to the saved value (empty here)', async () => {
    renderToggle(true);
    const input = document.querySelector('input:not([role="switch"])') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '12' } });
    expect(input.value).toBe('12');
    rejectOnce();

    fireEvent.focusOut(input);

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(input.value).toBe(''));
  });

  it('the server turned it off but the response was lost: after the refresh the prop is false and the switch ends off', async () => {
    rejectOnce();
    const view = renderToggle(true);

    fireEvent.click(toggleSwitch());
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(toggleSwitch().disabled).toBe(false));
    expect(isOn()).toBe(true);

    // The refreshed route now brings tracksExpiry = false
    view.rerender(
      <Boundary>
        <ProductExpiryToggle productId="p1" subdomain="shop" initialTracksExpiry={false} initialExpiryAlertDaysOverride={null} />
      </Boundary>,
    );

    await waitFor(() => expect(isOn()).toBe(false));
    expect(screen.queryByTestId('error-boundary')).toBeNull();
  });
});
