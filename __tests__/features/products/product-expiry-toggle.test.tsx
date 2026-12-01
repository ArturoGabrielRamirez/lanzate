/**
 * Expiry toggle error messages (stage 0 of expiry-activation-with-lots)
 *
 * When `updateProductAction` refuses to turn expiry tracking on (for example because a branch has
 * stock without lots), the detail page must tell the user WHY, not show the generic "could not load
 * the lots" text. Covers both places that enable tracking from the product detail:
 * - `ProductExpiryToggle` (the switch in the details card)
 * - `BatchTabEnableState` (the "Habilitar seguimiento" button of the batches tab; not exported, so it
 *   is rendered through `ProductAdminDetailTabs` with `?tab=batches` and `tracksExpiry = false`)
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import { ProductAdminDetailTabs } from '@/features/products/components/admin-detail/product-admin-detail-tabs';
import { ProductExpiryToggle } from '@/features/products/components/admin-detail/product-expiry-toggle';
import messages from '@/messages/es.json';

// Radix Tabs asks for requestAnimationFrame, which happy-dom doesn't provide as a global here
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number) as typeof requestAnimationFrame;
globalThis.cancelAnimationFrame ??= ((id: number) => clearTimeout(id)) as typeof cancelAnimationFrame;

const updateProductAction = mock();
const toastError = mock();

mock.module('@/features/products/actions/update-product.action', () => ({
  updateProductAction: (...args: unknown[]) => updateProductAction(...args),
}));

mock.module('sonner', () => ({
  toast: { error: (...args: unknown[]) => toastError(...args), success: mock(), info: mock() },
}));

const REFUSAL_KEY = 'errors.productExpiry.productHasUntrackedStock';
const REFUSAL_TEXT = messages.errors.productExpiry.productHasUntrackedStock;
const LOAD_ERROR_TEXT = messages.store.productExpiry.loadError;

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
      <ProductExpiryToggle productId="p1" initialTracksExpiry={false} initialExpiryAlertDaysOverride={null} />,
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
    await waitFor(() => expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('false'));
  });

  it('falls back to loadError when the refusal carries an empty message', async () => {
    updateProductAction.mockResolvedValue({ hasError: true, message: '', payload: null });
    renderToggle();

    fireEvent.click(screen.getByRole('switch'));

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0]?.[0]).toBe(LOAD_ERROR_TEXT);
    await waitFor(() => expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('false'));
  });

  it('keeps the switch on and shows no error when the server accepts', async () => {
    updateProductAction.mockResolvedValue({ hasError: false, message: 'ok', payload: null });
    renderToggle();

    fireEvent.click(screen.getByRole('switch'));

    await waitFor(() => expect(updateProductAction).toHaveBeenCalledTimes(1));
    expect(toastError).not.toHaveBeenCalled();
    expect(screen.getAllByRole('switch')[0]?.getAttribute('aria-checked')).toBe('true');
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
      <ProductAdminDetailTabs productId="p1" tracksExpiry={false} variantsContent={<div>variants</div>} />,
      { nuqs: { searchParams: { tab: 'batches' } } },
    );
  }

  it('shows the translated reason when the server refuses to enable tracking', async () => {
    updateProductAction.mockResolvedValue({ hasError: true, message: REFUSAL_KEY, payload: null });
    renderBatchesTab();

    fireEvent.click(screen.getByRole('button', { name: messages.store.productExpiry.enableState.cta }));

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0]?.[0]).toBe(REFUSAL_TEXT);
    expect(updateProductAction).toHaveBeenCalledWith('p1', { basicInfo: { tracksExpiry: true } });
  });

  it('falls back to loadError when the refusal carries an empty message', async () => {
    updateProductAction.mockResolvedValue({ hasError: true, message: '', payload: null });
    renderBatchesTab();

    fireEvent.click(screen.getByRole('button', { name: messages.store.productExpiry.enableState.cta }));

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0]?.[0]).toBe(LOAD_ERROR_TEXT);
  });
});
