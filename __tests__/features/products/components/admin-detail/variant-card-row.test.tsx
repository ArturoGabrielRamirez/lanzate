/**
 * VariantCardRow Tests
 *
 * The row of a variant in the "Variantes" tab of a product. A variant with no attributes (the only
 * one of a simple product) is named "Producto simple" and its SKU shows once: in its column on a
 * desktop, under the name on a phone. A variant with attributes is named by them. The "ver" action
 * is an eye.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';

let mobile = false;
mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => mobile }));
mock.module('@/features/products/actions/delete-product-by-subdomain.action', () => ({
  deleteProductBySubdomainAction: async () => ({ hasError: false }),
}));
mock.module('@/features/products/actions/delete-variant.action', () => ({
  deleteVariantAction: async () => ({ hasError: false }),
}));
mock.module('@/features/products/components/admin-detail/variant-price-inline-edit', () => ({
  VariantPriceInlineEdit: () => <span>precio</span>,
}));
mock.module('@/features/products/components/admin-detail/variant-stock-adjust', () => ({
  VariantStockAdjust: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));
mock.module('@/features/products/components/admin-detail/variant-stock-display', () => ({
  VariantStockDisplay: () => <span>stock</span>,
}));
mock.module('@/features/products/components/variant-form/edit-variant-dialog', () => ({
  EditVariantDialog: ({ trigger }: { trigger: React.ReactNode }) => <>{trigger}</>,
}));

const { VariantCardRow } = await import('@/features/products/components/admin-detail/variant-card-row');

afterEach(() => {
  cleanup();
  mobile = false;
});

const simpleVariant = {
  id: 'v1',
  sku: 'SKU-UNICO',
  barcode: null,
  price: 100,
  attributeValues: [],
  inventory: [],
} as never;

const sizedVariant = {
  id: 'v2',
  sku: 'SKU-M',
  barcode: '7791234567890',
  price: 100,
  attributeValues: [{ value: 'M', attribute: { name: 'Talle' } }],
  inventory: [],
} as never;

function renderRow(variant: never, isLastVariant: boolean) {
  return render(
    <VariantCardRow variant={variant} storeId="s1" productId="p1" subdomain="shop" isLastVariant={isLastVariant} />,
  );
}

describe('VariantCardRow', () => {
  it('names the variant of a simple product "Producto simple" and shows the SKU once on a desktop', () => {
    renderRow(simpleVariant, true);

    expect(screen.getByText('Producto simple')).toBeDefined();
    expect(screen.getAllByText('SKU-UNICO').length).toBe(1);
  });

  it('shows the SKU once, under the name, on a phone', () => {
    mobile = true;
    renderRow(simpleVariant, true);

    expect(screen.getByText('Producto simple')).toBeDefined();
    expect(screen.getAllByText('SKU-UNICO').length).toBe(1);
  });

  it('names a variant by its attributes and keeps the barcode under the name', () => {
    renderRow(sizedVariant, false);

    expect(screen.getByText('Talle: M')).toBeDefined();
    expect(screen.getByText('Cód.: 7791234567890')).toBeDefined();
    expect(screen.getAllByText('SKU-M').length).toBe(1);
  });

  it('uses an eye, not an arrow, for the link to the variant', () => {
    const { container } = renderRow(simpleVariant, true);

    expect(container.querySelector('svg.lucide-eye')).not.toBeNull();
    expect(container.querySelector('svg.lucide-arrow-right')).toBeNull();
  });
});
