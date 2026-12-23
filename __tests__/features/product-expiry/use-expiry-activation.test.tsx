/**
 * useExpiryActivation Tests (stage 5a, spec 6.2)
 *
 * The hook shared by the entry points that turn expiry tracking on. Each start() asks for a fresh preview and
 * decides, in this order:
 *   1. tooManyGaps or blockingGaps -> wizard in notice mode (tooManyGaps is looked at BEFORE "no gaps": with it
 *      both lists come empty and a direct activation would fail on the server);
 *   2. alreadyTracking -> router.refresh() only;
 *   3. declarable gaps -> wizard with cards, but only with both permissions (else toast noPermission);
 *   4. no gaps -> direct activation with the permission of `directPermission`
 *      (can_update_products: preview.canActivateDirect; can_manage_stock: preview.canDeclareLots).
 * Also: one retry when the direct activation fails with PRODUCT_HAS_UNTRACKED_STOCK, the guards of start(),
 * a new wizard key per opening, no duplicated toast/refresh when the wizard opens, and the no-connection case.
 *
 * It is rendered through a small harness component. Every action is mocked: nothing reaches the database.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import type { ExpiryActivationPreview, StockLotGapRow, UseExpiryActivationParams } from '@/features/product-expiry/types';
import messages from '@/messages/es.json';

const TODAY = '2026-12-01';
const activationTexts = messages.store.productExpiry.activation;

const refresh = mock(() => {});
const toastError = mock((_message: string) => {});
const toastSuccess = mock((_message: string) => {});
const toastInfo = mock((_message: string) => {});
const previewAction = mock(async (_subdomain: string, _productId: string): Promise<unknown> => ({}));
const activateAction = mock(async (_subdomain: string, _input: unknown): Promise<unknown> => ({
  hasError: false,
  message: '',
  payload: { lotsCreated: 1 },
}));

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }));
const actualNavigation = await import('next/navigation');
mock.module('next/navigation', () => ({
  ...actualNavigation,
  useRouter: () => ({ refresh, push: () => {}, replace: () => {}, back: () => {}, forward: () => {}, prefetch: () => {} }),
}));
mock.module('sonner', () => ({
  toast: { error: toastError, success: toastSuccess, info: toastInfo, warning: () => {}, promise: () => {} },
}));
mock.module('@/features/product-expiry/actions', () =>
  mockBarrelExports('features/product-expiry/actions/index.ts', {
    getExpiryActivationPreviewAction: previewAction,
    activateExpiryWithLotsAction: activateAction,
  }),
);

const { useExpiryActivation } = await import('@/features/product-expiry/hooks/use-expiry-activation');

const activateDirect = mock(async (): Promise<{ hasError: boolean; message: string }> => ({ hasError: false, message: '' }));
const onActivated = mock(() => {});

function gap(overrides: Partial<StockLotGapRow> = {}): StockLotGapRow {
  return {
    productId: 'p1',
    variantId: 'v1',
    branchId: 'b1',
    branchName: 'Centro',
    variantLabel: 'Entera',
    stock: 10,
    lots: 0,
    ...overrides,
  };
}

const GAP_A = gap();
const BLOCKING = { ...gap({ stock: -1 }), cause: 'STOCK_NOT_POSITIVE' as const };

function makePreview(overrides: Partial<ExpiryActivationPreview> = {}): ExpiryActivationPreview {
  return {
    alreadyTracking: false,
    gaps: [],
    blockingGaps: [],
    tooManyGaps: false,
    openOrders: null,
    canActivateDirect: true,
    canDeclareLots: true,
    today: TODAY,
    ...overrides,
  };
}

function answer(preview: ExpiryActivationPreview) {
  previewAction.mockImplementation(async () => ({ hasError: false, message: '', payload: preview }));
}

/** Renders the hook: a button that calls start() (never disabled, to test the guards), the pending flag and the wizard. */
function Harness(props: Partial<UseExpiryActivationParams>) {
  const { start, isPending, wizard } = useExpiryActivation({
    subdomain: 'shop',
    productId: 'p1',
    directPermission: 'can_update_products',
    activateDirect,
    onActivated,
    ...props,
  });
  return (
    <div>
      <button type="button" data-testid="start" onClick={start}>
        start
      </button>
      <span data-testid="pending">{isPending ? 'yes' : 'no'}</span>
      {wizard}
    </div>
  );
}

function renderHarness(props: Partial<UseExpiryActivationParams> = {}) {
  return render(<Harness {...props} />);
}

const start = () => fireEvent.click(screen.getByTestId('start'));
const pending = () => screen.getByTestId('pending').textContent;
const cards = () => screen.queryAllByTestId('expiry-activation-gap-card');
const dateInputs = () => screen.getAllByLabelText('Fecha de vencimiento') as HTMLInputElement[];
const noticeHeading = () => screen.queryByRole('heading', { name: activationTexts.blockedTitle });
const settle = () => waitFor(() => expect(pending()).toBe('no'));

beforeEach(() => {
  for (const fn of [refresh, toastError, toastSuccess, toastInfo, previewAction, activateAction, activateDirect, onActivated]) {
    fn.mockClear();
  }
  activateDirect.mockImplementation(async () => ({ hasError: false, message: '' }));
  activateAction.mockImplementation(async () => ({ hasError: false, message: '', payload: { lotsCreated: 1 } }));
  answer(makePreview());
});
afterEach(cleanup);

describe('useExpiryActivation: order of decision', () => {
  it('tooManyGaps with both lists empty goes to the notice and NEVER activates directly', async () => {
    answer(makePreview({ tooManyGaps: true, gaps: [], blockingGaps: [] }));
    renderHarness();

    start();

    await waitFor(() => expect(noticeHeading()).not.toBeNull());
    expect(activateDirect).not.toHaveBeenCalled();
    expect(onActivated).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(cards()).toHaveLength(0);
  });

  it('blocking gaps win over declarable gaps: notice, no cards', async () => {
    answer(makePreview({ gaps: [GAP_A], blockingGaps: [BLOCKING] }));
    renderHarness();

    start();

    await waitFor(() => expect(noticeHeading()).not.toBeNull());
    expect(cards()).toHaveLength(0);
    expect(activateDirect).not.toHaveBeenCalled();
  });

  it('blocking gaps win over alreadyTracking (the flag is looked at second)', async () => {
    answer(makePreview({ alreadyTracking: true, blockingGaps: [BLOCKING] }));
    renderHarness();

    start();

    await waitFor(() => expect(noticeHeading()).not.toBeNull());
    expect(refresh).not.toHaveBeenCalled();
  });

  it('alreadyTracking only refreshes: no activation, no toast, no onActivated, no wizard', async () => {
    answer(makePreview({ alreadyTracking: true }));
    renderHarness();

    start();
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    await settle();

    expect(activateDirect).not.toHaveBeenCalled();
    expect(onActivated).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(cards()).toHaveLength(0);
    expect(noticeHeading()).toBeNull();
  });

  it('declarable gaps with both permissions open the wizard with cards', async () => {
    answer(makePreview({ gaps: [GAP_A] }));
    renderHarness();

    start();

    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(activateDirect).not.toHaveBeenCalled();
  });

  it('declarable gaps without can_update_products: noPermission, no wizard', async () => {
    answer(makePreview({ gaps: [GAP_A], canActivateDirect: false }));
    renderHarness();

    start();
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));

    expect(toastError.mock.calls[0][0]).toBe(activationTexts.noPermission);
    expect(cards()).toHaveLength(0);
    expect(activateDirect).not.toHaveBeenCalled();
  });

  it('declarable gaps without can_manage_stock: noPermission, no wizard', async () => {
    answer(makePreview({ gaps: [GAP_A], canDeclareLots: false }));
    renderHarness();

    start();
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));

    expect(toastError.mock.calls[0][0]).toBe(activationTexts.noPermission);
    expect(cards()).toHaveLength(0);
  });
});

describe('useExpiryActivation: direct activation and directPermission', () => {
  it('can_update_products (toggle): only can_update_products and no gaps activates', async () => {
    answer(makePreview({ canActivateDirect: true, canDeclareLots: false }));
    renderHarness({ directPermission: 'can_update_products' });

    start();

    await waitFor(() => expect(onActivated).toHaveBeenCalledTimes(1));
    expect(activateDirect).toHaveBeenCalledTimes(1);
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    expect(toastSuccess.mock.calls[0][0]).toBe(messages.success.productExpiry.expiryTrackingEnabled);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('can_update_products: without that permission (only stock) it says noPermission and does not activate', async () => {
    answer(makePreview({ canActivateDirect: false, canDeclareLots: true }));
    renderHarness({ directPermission: 'can_update_products' });

    start();
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));

    expect(toastError.mock.calls[0][0]).toBe(activationTexts.noPermission);
    expect(activateDirect).not.toHaveBeenCalled();
    expect(onActivated).not.toHaveBeenCalled();
  });

  it('can_manage_stock (row): only can_manage_stock and no gaps activates', async () => {
    answer(makePreview({ canActivateDirect: false, canDeclareLots: true }));
    renderHarness({ directPermission: 'can_manage_stock' });

    start();

    await waitFor(() => expect(onActivated).toHaveBeenCalledTimes(1));
    expect(activateDirect).toHaveBeenCalledTimes(1);
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('can_manage_stock: without that permission (only update) it says noPermission and does not activate', async () => {
    answer(makePreview({ canActivateDirect: true, canDeclareLots: false }));
    renderHarness({ directPermission: 'can_manage_stock' });

    start();
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));

    expect(toastError.mock.calls[0][0]).toBe(activationTexts.noPermission);
    expect(activateDirect).not.toHaveBeenCalled();
  });

  it('works without onActivated', async () => {
    renderHarness({ onActivated: undefined });

    start();

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledTimes(1));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('an error of the direct activation is shown translated, with its values, and nothing else runs', async () => {
    activateDirect.mockImplementation(async () => ({
      hasError: true,
      message: 'errors.productExpiry.productAlreadyTrackingExpiry',
    }));
    renderHarness();

    start();
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));

    expect(toastError.mock.calls[0][0]).toBe(messages.errors.productExpiry.productAlreadyTrackingExpiry);
    expect(onActivated).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('an error of the preview shows the real message of the server', async () => {
    previewAction.mockImplementation(async () => ({ hasError: true, message: 'errors.store.noPermission', payload: null }));
    renderHarness();

    start();
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));

    expect(toastError.mock.calls[0][0]).toBe(messages.errors.store.noPermission);
    expect(activateDirect).not.toHaveBeenCalled();
    expect(cards()).toHaveLength(0);
  });

  it('an error of the preview without a message shows the generic one', async () => {
    previewAction.mockImplementation(async () => ({ hasError: true, message: '', payload: null }));
    renderHarness();

    start();
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));

    expect(toastError.mock.calls[0][0]).toBe(messages.errors.productExpiry.actionFailed);
  });

  it('a preview without error but without payload also shows the generic message (never activates)', async () => {
    previewAction.mockImplementation(async () => ({ hasError: false, message: '', payload: null }));
    renderHarness();

    start();
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));

    expect(activateDirect).not.toHaveBeenCalled();
  });
});

describe('useExpiryActivation: retry when stock appeared meanwhile', () => {
  const untracked = { hasError: true, message: 'errors.productExpiry.productHasUntrackedStock' };

  it('asks the preview a second time and, with gaps now, opens the wizard (no error toast)', async () => {
    previewAction
      .mockImplementationOnce(async () => ({ hasError: false, message: '', payload: makePreview() }))
      .mockImplementation(async () => ({ hasError: false, message: '', payload: makePreview({ gaps: [GAP_A] }) }));
    activateDirect.mockImplementation(async () => untracked);
    renderHarness();

    start();

    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(previewAction).toHaveBeenCalledTimes(2);
    expect(activateDirect).toHaveBeenCalledTimes(1);
    expect(toastError).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('retries only once: a second refusal shows the reason and stops (no loop)', async () => {
    activateDirect.mockImplementation(async () => untracked);
    renderHarness();

    start();
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    await settle();

    expect(previewAction).toHaveBeenCalledTimes(2);
    expect(activateDirect).toHaveBeenCalledTimes(2);
    expect(toastError.mock.calls[0][0]).toBe(messages.errors.productExpiry.productHasUntrackedStock);
    expect(onActivated).not.toHaveBeenCalled();
  });

  it('the retry that goes through activates once: one toast, one onActivated, one refresh', async () => {
    activateDirect.mockImplementationOnce(async () => untracked).mockImplementation(async () => ({ hasError: false, message: '' }));
    renderHarness();

    start();
    await waitFor(() => expect(onActivated).toHaveBeenCalledTimes(1));

    expect(previewAction).toHaveBeenCalledTimes(2);
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('other refusals do not retry', async () => {
    activateDirect.mockImplementation(async () => ({ hasError: true, message: 'errors.productExpiry.actionFailed' }));
    renderHarness();

    start();
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));

    expect(previewAction).toHaveBeenCalledTimes(1);
    expect(activateDirect).toHaveBeenCalledTimes(1);
  });
});

describe('useExpiryActivation: start() and the wizard', () => {
  it('while it is working, a second start() does nothing (guard on isPending)', async () => {
    let finish: (value: unknown) => void = () => {};
    previewAction.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    renderHarness();

    start();
    await waitFor(() => expect(pending()).toBe('yes'));
    start();
    start();

    expect(previewAction).toHaveBeenCalledTimes(1);
    finish({ hasError: false, message: '', payload: makePreview() });
    await waitFor(() => expect(onActivated).toHaveBeenCalledTimes(1));
    expect(previewAction).toHaveBeenCalledTimes(1);
    expect(activateDirect).toHaveBeenCalledTimes(1);
  });

  it('with the wizard open, start() does nothing: no new preview and what was typed is kept', async () => {
    answer(makePreview({ gaps: [GAP_A] }));
    renderHarness();
    start();
    await waitFor(() => expect(cards()).toHaveLength(1));
    fireEvent.change(dateInputs()[0], { target: { value: '2026-12-10' } });

    start();
    await settle();

    expect(previewAction).toHaveBeenCalledTimes(1);
    expect(dateInputs()[0].value).toBe('2026-12-10');
  });

  it('every start() asks a new preview and remounts the wizard: nothing of the previous opening is left', async () => {
    answer(makePreview({ gaps: [GAP_A] }));
    renderHarness();
    start();
    await waitFor(() => expect(cards()).toHaveLength(1));
    fireEvent.change(dateInputs()[0], { target: { value: '2026-12-10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    fireEvent.click(await screen.findByRole('button', { name: activationTexts.discardConfirm }));
    await waitFor(() => expect(cards()).toHaveLength(0));
    // The stock changed in between: the second preview is another one
    answer(makePreview({ gaps: [gap({ stock: 3 })] }));

    start();

    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(previewAction).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Sin lote: 3')).toBeDefined();
    expect(dateInputs()[0].value).toBe('');
  });

  it('there is no wizard element until a preview opens it', () => {
    renderHarness();

    expect(cards()).toHaveLength(0);
    expect(noticeHeading()).toBeNull();
    expect(previewAction).not.toHaveBeenCalled();
  });

  it('opening the wizard does not repeat toast, refresh or onActivated (the wizard does the success)', async () => {
    answer(makePreview({ gaps: [GAP_A] }));
    renderHarness();

    start();
    await waitFor(() => expect(cards()).toHaveLength(1));
    await settle();

    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    expect(onActivated).not.toHaveBeenCalled();
  });

  it('the wizard that goes through: exactly one toast, one refresh and one onActivated', async () => {
    answer(makePreview({ gaps: [GAP_A] }));
    renderHarness();
    start();
    await waitFor(() => expect(cards()).toHaveLength(1));
    fireEvent.change(dateInputs()[0], { target: { value: '2026-12-10' } });

    fireEvent.click(screen.getByRole('button', { name: 'Activar y crear 1 lote' }));

    await waitFor(() => expect(onActivated).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    expect(activateDirect).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
  });

  it('cancelling the wizard runs no onActivated', async () => {
    answer(makePreview({ gaps: [GAP_A] }));
    renderHarness();
    start();
    await waitFor(() => expect(cards()).toHaveLength(1));

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(cards()).toHaveLength(0));
    expect(onActivated).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('useExpiryActivation: no connection (the server action rejects)', () => {
  it('the preview rejects: generic toast, refresh, no onActivated, and start() does not throw', async () => {
    previewAction.mockImplementation(async () => {
      throw new Error('Failed to fetch');
    });
    renderHarness();

    start();

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toBe(messages.errors.productExpiry.actionFailed);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    await settle();
    expect(onActivated).not.toHaveBeenCalled();
    expect(activateDirect).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('the direct activation rejects: generic toast, refresh (it may have been applied), no onActivated', async () => {
    activateDirect.mockImplementation(async () => {
      throw new Error('Failed to fetch');
    });
    renderHarness();

    start();

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toBe(messages.errors.productExpiry.actionFailed);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    await settle();
    expect(onActivated).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('the retry preview rejects: still a single generic toast', async () => {
    previewAction
      .mockImplementationOnce(async () => ({ hasError: false, message: '', payload: makePreview() }))
      .mockImplementation(async () => {
        throw new Error('Failed to fetch');
      });
    activateDirect.mockImplementation(async () => ({ hasError: true, message: 'errors.productExpiry.productHasUntrackedStock' }));
    renderHarness();

    start();

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toBe(messages.errors.productExpiry.actionFailed);
    await settle();
    expect(toastError).toHaveBeenCalledTimes(1);
  });

  it('after a failure start() works again', async () => {
    previewAction.mockImplementationOnce(async () => {
      throw new Error('Failed to fetch');
    });
    renderHarness();
    start();
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    await settle();

    start();

    await waitFor(() => expect(onActivated).toHaveBeenCalledTimes(1));
  });
});
