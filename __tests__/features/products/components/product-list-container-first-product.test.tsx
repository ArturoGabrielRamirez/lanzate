/**
 * ProductListContainer empty state, first-time guidance (stage 4: G3)
 *
 * The "create product" button of the empty list passes isFirstProduct to the create form only when
 * there are no filters AND the store has no products (total === 0). A filter with no results is not
 * "0 products": that state shows "clear filters" instead and no create form at all.
 * Real: intl, nuqs (testing adapter, filters come from the URL), EmptyState, ListFooter. Replaced:
 * CreateProductForm (spy on its props) and the row / header (never drawn when the list is empty).
 */

import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, mock } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import messages from '@/messages/es.json';

const formProps: Array<{ storeId: string; isFirstProduct?: boolean }> = [];
mock.module('@/features/products/components/create-form/create-product-form', () => ({
  CreateProductForm: (props: { storeId: string; isFirstProduct?: boolean; trigger: React.ReactNode }) => {
    formProps.push({ storeId: props.storeId, isFirstProduct: props.isFirstProduct });
    return <div data-testid="create-product-form">{props.trigger}</div>;
  },
}));
mock.module('@/features/products/components/product-card-row', () => ({ ProductCardRow: () => null }));
mock.module('@/features/products/components/product-list-column-header', () => ({ ProductListColumnHeader: () => null }));

const { ProductListContainer } = await import('@/features/products/components/product-list-container');

afterEach(() => {
  cleanup();
  formProps.length = 0;
});

function setup(options: { total: number; filters?: Record<string, string>; canCreate?: boolean; products?: never[] }) {
  return render(
    <ProductListContainer
      products={options.products ?? []}
      total={options.total}
      totalAll={options.total}
      page={1}
      pageSize={10}
      storeId="store-1"
      subdomain="mi-tienda"
      canCreate={options.canCreate ?? true}
    />,
    { nuqs: { searchParams: options.filters ?? {} } },
  );
}

const lastFlag = () => formProps[formProps.length - 1]?.isFirstProduct;

describe('ProductListContainer empty state: isFirstProduct', () => {
  it('no filters and total 0: the create form gets isFirstProduct=true', () => {
    setup({ total: 0 });
    expect(screen.getByTestId('create-product-form')).toBeTruthy();
    expect(formProps.length).toBeGreaterThan(0);
    expect(lastFlag()).toBe(true);
    expect(formProps[0].storeId).toBe('store-1');
  });

  it.each([
    ['search', { search: 'remera' }],
    ['status', { status: 'ACTIVE' }],
    ['sort', { sort: 'name-asc' }],
  ])('a %s filter with no results is NOT "0 products": no create form, "clear filters" instead', (_name, filters) => {
    setup({ total: 0, filters });
    expect(screen.queryByTestId('create-product-form')).toBeNull();
    expect(formProps).toHaveLength(0);
    expect(screen.getByRole('button', { name: messages.products.list.clearFilters })).toBeTruthy();
  });

  it('a filter with no results keeps the filtered description', () => {
    setup({ total: 0, filters: { search: 'remera' } });
    expect(screen.getByText(messages.products.list.noResultsFiltered)).toBeTruthy();
  });

  it('an empty page of a store that has products (total > 0) is not the first product', () => {
    setup({ total: 12 });
    expect(screen.getByTestId('create-product-form')).toBeTruthy();
    expect(lastFlag()).toBe(false);
  });

  it('without create permission there is no create form at all', () => {
    setup({ total: 0, canCreate: false });
    expect(screen.queryByTestId('create-product-form')).toBeNull();
    expect(formProps).toHaveLength(0);
  });
});
