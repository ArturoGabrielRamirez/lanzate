/**
 * EditProductFormContent: the inline "Agregar lote" section (stage 5b)
 *
 * The section shows only when the form switch is on AND the product already tracks expiry in the database
 * (`basicInfo.tracksExpiry`, seeded once from the product), the product has no variants, the user can manage
 * stock and the subdomain is known. While the product does not track expiry yet the switch saves nothing, so
 * a lot could not be created: the section stays hidden.
 *
 * The form body (ProductFormContent) and every action are mocked: nothing reaches the server.
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, render, screen } from '@/__tests__/helpers/render-with-intl';
import { EditProductProvider, EditToCreateBridge } from '@/features/products/components/edit-form/edit-product-provider';
import messages from '@/messages/es.json';

mock.module('@/features/products/components/shared/product-form-content', () => ({ ProductFormContent: () => <div data-testid="form-body" /> }));
mock.module('@/features/products/components/edit-form/edit-product-dialog-header', () => ({ EditProductDialogHeader: () => null }));
mock.module('@/features/products/actions', () => ({ updateProductAction: async () => ({ hasError: false }) }));
mock.module('@/features/product-expiry/actions/create-batch.action', () => ({ createBatchAction: async () => ({ hasError: false }) }));
mock.module('@/features/stores/actions/get-branches.action', () => ({
  getBranchesAction: async () => ({ hasError: false, payload: { data: [{ id: 'b1', name: 'Principal' }] } }),
}));
mock.module('@/features/products/utils/delete-product-image-files', () => ({ deleteProductImageFiles: async () => {} }));

// Radix Collapsible asks for requestAnimationFrame, which happy-dom doesn't provide as a global here
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number) as typeof requestAnimationFrame;
globalThis.cancelAnimationFrame ??= ((id: number) => clearTimeout(id)) as typeof cancelAnimationFrame;

const { EditProductFormContent } = await import('@/features/products/components/edit-form/edit-product-form-content');

afterEach(() => cleanup());

const addLotTitle = messages.products.edit.batchSection.title;

function renderContent(options: {
  savedTracksExpiry: boolean;
  formTracksExpiry: boolean;
  hasVariants?: boolean;
  canManageStock?: boolean;
  subdomain?: string;
}) {
  const values = {
    basicInfo: { name: 'Remera', tracksExpiry: options.savedTracksExpiry },
    variants: { hasVariants: options.hasVariants ?? false },
    configurations: { tracksExpiry: options.formTracksExpiry },
  };
  return render(
    <EditProductProvider initialValues={values as never}>
      <EditToCreateBridge>
        <EditProductFormContent
          productId="prod-1"
          storeId="store-1"
          subdomain={'subdomain' in options ? options.subdomain : 'tienda'}
          canManageStock={options.canManageStock ?? true}
        />
      </EditToCreateBridge>
    </EditProductProvider>,
  );
}

describe('the "Agregar lote" section of the edit form', () => {
  it('shows when the product tracks expiry in the database, the switch is on and the user can manage stock', () => {
    renderContent({ savedTracksExpiry: true, formTracksExpiry: true });

    expect(screen.getByText(addLotTitle)).toBeTruthy();
  });

  it('does not show while the product does not track expiry yet, even with the switch on (basicInfo.tracksExpiry false)', () => {
    renderContent({ savedTracksExpiry: false, formTracksExpiry: true });

    expect(screen.getByTestId('form-body')).toBeTruthy();
    expect(screen.queryByText(addLotTitle)).toBeNull();
  });

  it('does not show with the switch off', () => {
    renderContent({ savedTracksExpiry: true, formTracksExpiry: false });

    expect(screen.queryByText(addLotTitle)).toBeNull();
  });

  it('does not show for a product with variants', () => {
    renderContent({ savedTracksExpiry: true, formTracksExpiry: true, hasVariants: true });

    expect(screen.queryByText(addLotTitle)).toBeNull();
  });

  it('does not show without can_manage_stock', () => {
    renderContent({ savedTracksExpiry: true, formTracksExpiry: true, canManageStock: false });

    expect(screen.queryByText(addLotTitle)).toBeNull();
  });

  it('does not show without a subdomain', () => {
    renderContent({ savedTracksExpiry: true, formTracksExpiry: true, subdomain: undefined });

    expect(screen.queryByText(addLotTitle)).toBeNull();
  });
});
