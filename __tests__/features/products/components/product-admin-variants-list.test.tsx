/**
 * ProductAdminVariantsList title (first-time guidance, stage 4: G3, "E")
 * The variants list of the product detail says "Variantes (lo que se vende)" (also on the variant
 * detail, with excludeVariantId); the products list row keeps "Variantes del producto".
 * Replaced: the variant row, the edit form, the column header (not what is tested).
 */

import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, mock } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { PRODUCT_CARD_ROW_MESSAGES } from '@/features/products/constants';
import messages from '@/messages/es.json';

mock.module('@/features/products/components/admin-detail/variant-card-row', () => ({
  VariantCardRow: ({ variant }: { variant: { id: string } }) => <div data-testid="variant-row">{variant.id}</div>,
}));
mock.module('@/features/products/components/admin-detail/variant-list-column-header', () => ({ VariantListColumnHeader: () => null }));
mock.module('@/features/products/components/edit-form/edit-product-form', () => ({ EditProductForm: () => null }));

const { ProductAdminVariantsList } = await import('@/features/products/components/admin-detail/product-admin-variants-list');

afterEach(cleanup);

const SELL_TITLE = 'Variantes (lo que se vende)';
const variant = (id: string) => ({ id, attributeValues: [] }) as never;

function setup(variants: never[], excludeVariantId?: string) {
  return render(
    <ProductAdminVariantsList
      variants={variants}
      storeId="s1"
      productId="p1"
      subdomain="shop"
      excludeVariantId={excludeVariantId}
    />,
  );
}

describe('ProductAdminVariantsList title', () => {
  it('the messages say what the plan says', () => {
    expect(messages.products.cardRow.variantsSellTitle).toBe(SELL_TITLE);
    expect(PRODUCT_CARD_ROW_MESSAGES.VARIANTS_SELL_TITLE).toBe('products.cardRow.variantsSellTitle');
  });

  it('the product detail shows "Variantes (lo que se vende)" with its count', () => {
    setup([variant('v1'), variant('v2')]);
    expect(screen.getByText(SELL_TITLE)).toBeTruthy();
    expect(screen.queryByText(messages.products.cardRow.variantsTitle)).toBeNull();
    expect(screen.getAllByTestId('variant-row')).toHaveLength(2);
  });

  it('the variant detail (excludeVariantId) shows the same title, counting the other variants', () => {
    setup([variant('v1'), variant('v2'), variant('v3')], 'v2');
    expect(screen.getByText(SELL_TITLE)).toBeTruthy();
    expect(screen.getAllByTestId('variant-row')).toHaveLength(2);
    expect(screen.queryByText('v2')).toBeNull();
  });

  it('with no variants left it keeps the title and shows the empty state', () => {
    setup([variant('v1')], 'v1');
    expect(screen.getByText(SELL_TITLE)).toBeTruthy();
    expect(screen.queryAllByTestId('variant-row')).toHaveLength(0);
  });
});
