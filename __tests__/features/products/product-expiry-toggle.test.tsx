/**
 * Expiry toggle error messages (stage 0 of expiry-activation-with-lots)
 *
 * When `updateProductAction` refuses to turn expiry tracking on (for example because a branch has
 * stock without lots), the detail page must tell the user WHY, not show the generic "could not load
 * the lots" text. Covers both places that enable tracking from the product detail:
 * - `ProductExpiryToggle` (the switch in the details card)
 * - `BatchTabEnableState` (the "Habilitar seguimiento" button of the batches tab; not exported, so it
 *   is rendered through `ProductAdminDetailTabs` with `?tab=batches` and `tracksExpiry = false`)
 *
 * Stage 5a: the toggle no longer calls `updateProductAction` first. It goes through `useExpiryActivation`,
 * which asks `getExpiryActivationPreviewAction` and decides (direct activation, wizard, notice, refresh).
 * That is why the preview action is mocked here (the whole actions barrel) and the toggle gets `subdomain`.
 * The full decision matrix lives in `__tests__/features/product-expiry/use-expiry-activation-toggle.test.tsx`.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import messages from '@/messages/es.json';

// Radix Tabs asks for requestAnimationFrame, which happy-dom doesn't provide as a global here
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number) as typeof requestAnimationFrame;
globalThis.cancelAnimationFrame ??= ((id: number) => clearTimeout(id)) as typeof cancelAnimationFrame;

const updateProductAction = mock();
const toastError = mock();
const refresh = mock(() => {});
const previewAction = mock(async (_subdomain: string, _productId: string): Promise<unknown> => ({}));
const activateAction = mock(async (_subdomain: string, _input: unknown): Promise<unknown> => ({}));

/** A preview of a product with no stock without lots: the toggle activates it directly. */
const NO_GAPS_PREVIEW = {
  hasError: false,
  message: '',
  payload: {
    alreadyTracking: false,
    tooManyGaps: false,
    gaps: [],
    blockingGaps: [],
    openOrders: null,
    canActivateDirect: true,
    canDeclareLots: true,
    today: '2026-12-01',
  },
};

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }));
// Everything else from next/navigation stays real; only the router is replaced
const actualNavigation = await import('next/navigation');
mock.module('next/navigation', () => ({
  ...actualNavigation,
  useRouter: () => ({ refresh, push: () => {}, replace: () => {}, back: () => {}, forward: () => {}, prefetch: () => {} }),
}));
mock.module('@/features/products/actions/update-product.action', () => ({
  updateProductAction: (...args: unknown[]) => updateProductAction(...args),
}));
mock.module('@/features/product-expiry/actions', () =>
  mockBarrelExports('features/product-expiry/actions/index.ts', {
    getExpiryActivationPreviewAction: previewAction,
    activateExpiryWithLotsAction: activateAction,
  }),
);

mock.module('sonner', () => ({
  toast: { error: (...args: unknown[]) => toastError(...args), success: mock(), info: mock() },
}));

const { ProductAdminDetailTabs } = await import('@/features/products/components/admin-detail/product-admin-detail-tabs');
const { ProductExpiryToggle } = await import('@/features/products/components/admin-detail/product-expiry-toggle');

beforeEach(() => {
  refresh.mockClear();
  previewAction.mockClear();
  previewAction.mockImplementation(async () => NO_GAPS_PREVIEW);
});

const REFUSAL_KEY = 'errors.productExpiry.productHasUntrackedStock';
const REFUSAL_TEXT = messages.errors.productExpiry.productHasUntrackedStock;
const LOAD_ERROR_TEXT = messages.store.productExpiry.loadError;
const ACTION_FAILED_TEXT = messages.errors.productExpiry.actionFailed;

describe('ProductExpiryToggle', () => {
  beforeEach(() => {
    updateProductAction.mockReset();
    toastError.mockReset();
  });
  afterEach(() => {
    cleanup();
  });

  function renderToggle() {
    return render(
      <ProductExpiryToggle
        productId="p1"
        subdomain="shop"
        initialTracksExpiry={false}
        initialExpiryAlertDaysOverride={null}
      />,
    );
  }

  it('shows the translated reason and turns the switch back off when the server refuses', async () => {
    updateProductAction.mockResolvedValue({ hasError: true, message: REFUSAL_KEY, payload: null });
    renderToggle();

    const toggle = screen.getByRole('switch');
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(toggle);

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0]?.[0]).toBe(REFUSAL_TEXT);
    expect(toastError.mock.calls[0]?.[0]).not.toBe(LOAD_ERROR_TEXT);
    expect(updateProductAction).toHaveBeenCalledWith('p1', { basicInfo: { tracksExpiry: true } });
    // Stage 5a: this refusal means "stock appeared meanwhile", so the hook looks once more (two previews, two
    // activation attempts) and then shows the reason a single time
    expect(previewAction).toHaveBeenCalledTimes(2);
    expect(updateProductAction).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('false'));
  });

  it('falls back to the generic action-failed text when the refusal carries an empty message', async () => {
    updateProductAction.mockResolvedValue({ hasError: true, message: '', payload: null });
    renderToggle();

    fireEvent.click(screen.getByRole('switch'));

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    // Stage 5a: the fallback of the hook is ACTION_FAILED (loadError stays for turning tracking off)
    expect(toastError.mock.calls[0]?.[0]).toBe(ACTION_FAILED_TEXT);
    expect(previewAction).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('false'));
  });

  it('keeps the switch on and shows no error when the server accepts', async () => {
    updateProductAction.mockResolvedValue({ hasError: false, message: 'ok', payload: null });
    renderToggle();

    fireEvent.click(screen.getByRole('switch'));

    await waitFor(() => expect(updateProductAction).toHaveBeenCalledTimes(1));
    expect(toastError).not.toHaveBeenCalled();
    // The switch turns on after the await (onActivated), not by hand
    await waitFor(() => expect(screen.getAllByRole('switch')[0]?.getAttribute('aria-checked')).toBe('true'));
  });
});

describe('BatchTabEnableState (through ProductAdminDetailTabs)', () => {
  beforeEach(() => {
    updateProductAction.mockReset();
    toastError.mockReset();
  });
  afterEach(() => {
    cleanup();
  });

  function renderBatchesTab() {
    return render(
      <ProductAdminDetailTabs productId="p1" subdomain="shop" tracksExpiry={false} variantsContent={<div>variants</div>} />,
      { nuqs: { searchParams: { tab: 'batches' } } },
    );
  }

  const clickEnable = () => fireEvent.click(screen.getByRole('button', { name: messages.store.productExpiry.enableState.cta }));
  const activationTexts = messages.store.productExpiry.activation;
  const GAP = { productId: 'p1', variantId: 'v1', branchId: 'b1', branchName: 'Principal', variantLabel: 'Chica', stock: 5, lots: 0 };

  it('shows the translated reason when the server refuses to enable tracking', async () => {
    updateProductAction.mockResolvedValue({ hasError: true, message: REFUSAL_KEY, payload: null });
    renderBatchesTab();

    clickEnable();

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0]?.[0]).toBe(REFUSAL_TEXT);
    expect(updateProductAction).toHaveBeenCalledWith('p1', { basicInfo: { tracksExpiry: true } });
    // Stage 5b: the button goes through the hook, so the preview is asked with the subdomain it now receives
    expect(previewAction).toHaveBeenCalledWith('shop', 'p1');
  });

  it('falls back to the generic action-failed text when the refusal carries an empty message', async () => {
    updateProductAction.mockResolvedValue({ hasError: true, message: '', payload: null });
    renderBatchesTab();

    clickEnable();

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    // Stage 5b: the fallback of the hook is ACTION_FAILED (loadError stays for turning tracking off)
    expect(toastError.mock.calls[0]?.[0]).toBe(ACTION_FAILED_TEXT);
    expect(toastError.mock.calls[0]?.[0]).not.toBe(LOAD_ERROR_TEXT);
  });

  it('activates directly (updateProductAction) when no stock is without lots', async () => {
    updateProductAction.mockResolvedValue({ hasError: false, message: 'ok', payload: null });
    renderBatchesTab();

    clickEnable();

    await waitFor(() => expect(updateProductAction).toHaveBeenCalledTimes(1));
    expect(updateProductAction).toHaveBeenCalledWith('p1', { basicInfo: { tracksExpiry: true } });
    expect(toastError).not.toHaveBeenCalled();
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it('opens the lots wizard and does not call updateProductAction when there is stock without lots (with desfase)', async () => {
    previewAction.mockImplementation(async () => ({
      ...NO_GAPS_PREVIEW,
      payload: { ...NO_GAPS_PREVIEW.payload, gaps: [GAP] },
    }));
    renderBatchesTab();

    clickEnable();

    expect(await screen.findAllByTestId('expiry-activation-gap-card')).toHaveLength(1);
    expect(updateProductAction).not.toHaveBeenCalled();
  });

  it('uses can_update_products for the direct activation: without it, noPermission and nothing is saved', async () => {
    previewAction.mockImplementation(async () => ({
      ...NO_GAPS_PREVIEW,
      payload: { ...NO_GAPS_PREVIEW.payload, canActivateDirect: false, canDeclareLots: true },
    }));
    renderBatchesTab();

    clickEnable();

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0]?.[0]).toBe(activationTexts.noPermission);
    expect(updateProductAction).not.toHaveBeenCalled();
  });

  it('shows the enabled content instead of the button when the product already tracks expiry', () => {
    render(
      <ProductAdminDetailTabs
        productId="p1"
        subdomain="shop"
        tracksExpiry
        variantsContent={<div>variants</div>}
        batchesContent={<div data-testid="batches-content" />}
      />,
      { nuqs: { searchParams: { tab: 'batches' } } },
    );

    expect(screen.getByTestId('batches-content')).toBeTruthy();
    expect(screen.queryByRole('button', { name: messages.store.productExpiry.enableState.cta })).toBeNull();
  });
});
