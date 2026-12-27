/**
 * OptionsVariantsStep: expiry switch while the product does not track expiry yet (stage 5b)
 *
 * In edit mode `basicInfo.tracksExpiry` is the state saved in the database (seeded once, never changed by the
 * switch). While it is false the switch saves nothing, so the step:
 * - shows a notice (with a link to the batches tab of the product detail) once the switch is on,
 * - hides the "Lote inicial" form and the "Ir a Vencimientos" link,
 * - links with `/{locale}/stores/{subdomain}/products/{productId}?tab=batches` (only with a productId).
 * Creating a product is unchanged (no notice, "Lote inicial" appears), and a product that already tracks
 * expiry in the database shows no notice.
 *
 * Rendered with the real providers and the real Spanish messages; only the branches action is mocked.
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl';
import { CreateProductProvider } from '@/features/products/components/create-form/create-product-provider';
import { EditProductProvider, EditToCreateBridge } from '@/features/products/components/edit-form/edit-product-provider';
import messages from '@/messages/es.json';

// The step reads locale and subdomain from the route params
const actualNavigation = await import('next/navigation');
mock.module('next/navigation', () => ({
  ...actualNavigation,
  useParams: () => ({ locale: 'es', subdomain: 'tienda' }),
}));
mock.module('@/features/stores/actions/get-branches.action', () => ({
  getBranchesAction: async () => ({ hasError: false, payload: { data: [{ id: 'b1', name: 'Principal' }] } }),
}));

// Radix / motion pieces ask for requestAnimationFrame, which happy-dom may not provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number) as typeof requestAnimationFrame;
globalThis.cancelAnimationFrame ??= ((id: number) => clearTimeout(id)) as typeof cancelAnimationFrame;

const { OptionsVariantsStep } = await import('@/features/products/components/create-form/steps/options-variants-step');

afterEach(() => cleanup());

const texts = messages.products.create.steps.optionsVariants;
const configTexts = messages.products.create.steps.configurations;

/** A saved simple product that does (or does not) track expiry in the database. */
function editValues(options: { savedTracksExpiry: boolean; formTracksExpiry?: boolean; hasVariants?: boolean }) {
  return {
    basicInfo: { name: 'Remera', tracksExpiry: options.savedTracksExpiry },
    variants: {
      hasVariants: options.hasVariants ?? false,
      simpleVariant: { id: 'sv1', price: 10, stock: 5, totalStock: 5, barcode: '', sku: '' },
    },
    configurations: { tracksExpiry: options.formTracksExpiry ?? options.savedTracksExpiry, trackInventory: true },
  };
}

function renderEditStep(options: Parameters<typeof editValues>[0], productId: string | null = 'prod-1') {
  return render(
    <EditProductProvider initialValues={editValues(options) as never}>
      <EditToCreateBridge>
        <OptionsVariantsStep isEditing productId={productId ?? undefined} storeId="store-1" />
      </EditToCreateBridge>
    </EditProductProvider>,
  );
}

const switchRow = () => screen.getByText(configTexts.tracksExpiryLabel);
const notice = () => screen.queryByText(texts.expiryActivateFromDetail);
const noticeLink = () => screen.queryByRole('link', { name: texts.expiryActivateFromDetailLink });
const initialBatchTitle = () => screen.queryByText(configTexts.initialBatchTitle);
const manageLink = () => screen.queryByRole('link', { name: texts.expiryManageLink });

describe('editing a product that does not track expiry yet', () => {
  it('shows no notice while the switch is off', () => {
    renderEditStep({ savedTracksExpiry: false });

    expect(notice()).toBeNull();
    expect(initialBatchTitle()).toBeNull();
  });

  it('turning the switch on shows the notice with a link to the batches tab of the detail', async () => {
    renderEditStep({ savedTracksExpiry: false });

    fireEvent.click(switchRow());

    expect(await screen.findByText(texts.expiryActivateFromDetail)).toBeTruthy();
    const link = noticeLink() as HTMLAnchorElement;
    expect(link).not.toBeNull();
    expect(link.getAttribute('href')).toBe('/es/stores/tienda/products/prod-1?tab=batches');
    expect(link.getAttribute('target')).toBe('_blank');
  });

  it('hides "Lote inicial" and the "Ir a Vencimientos" link while it does not track', async () => {
    renderEditStep({ savedTracksExpiry: false });

    fireEvent.click(switchRow());
    await screen.findByText(texts.expiryActivateFromDetail);

    expect(initialBatchTitle()).toBeNull();
    expect(manageLink()).toBeNull();
  });

  it('does not lock the stock while it does not track (the unlimited-stock button stays usable)', async () => {
    renderEditStep({ savedTracksExpiry: false });
    fireEvent.click(switchRow());
    await screen.findByText(texts.expiryActivateFromDetail);

    const unlimited = screen.getByRole('button', { name: texts.unlimitedStockLabel }) as HTMLButtonElement;
    expect(unlimited.disabled).toBe(false);
  });

  it('locks the stock when the product already tracks expiry in the database', () => {
    renderEditStep({ savedTracksExpiry: true });

    const unlimited = screen.getByRole('button', { name: texts.unlimitedStockLabel }) as HTMLButtonElement;
    expect(unlimited.disabled).toBe(true);
  });

  it('shows the notice already when the form opens with the switch on (no change needed)', () => {
    renderEditStep({ savedTracksExpiry: false, formTracksExpiry: true });

    expect(notice()).not.toBeNull();
    expect(initialBatchTitle()).toBeNull();
  });

  it('shows the notice without the link when the product id is missing', () => {
    renderEditStep({ savedTracksExpiry: false, formTracksExpiry: true }, null);

    expect(notice()).not.toBeNull();
    expect(noticeLink()).toBeNull();
  });

  it('turning the switch off again removes the notice', async () => {
    renderEditStep({ savedTracksExpiry: false, formTracksExpiry: true });
    expect(notice()).not.toBeNull();

    fireEvent.click(switchRow());

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(notice()).toBeNull();
  });
});

describe('editing a product that already tracks expiry', () => {
  it('shows no notice, and the manage link (a simple product)', () => {
    renderEditStep({ savedTracksExpiry: true });

    expect(notice()).toBeNull();
    expect(noticeLink()).toBeNull();
    expect(manageLink()).not.toBeNull();
  });
});

describe('creating a product', () => {
  it('turning the switch on shows no notice and the "Lote inicial" form (unchanged)', async () => {
    // Already past the kind / type questions (a price and a weight are evidence of both answers)
    const resolved = {
      variants: { simpleVariant: { price: 10, stock: 0, barcode: '', sku: '' } },
      configurations: { physical: { weight: 1 } },
    };
    render(
      <CreateProductProvider initialValues={resolved as never}>
        <OptionsVariantsStep storeId="store-1" />
      </CreateProductProvider>,
    );

    fireEvent.click(await screen.findByText(configTexts.tracksExpiryLabel));

    expect(await screen.findByText(configTexts.initialBatchTitle)).toBeTruthy();
    expect(notice()).toBeNull();
  });
});
