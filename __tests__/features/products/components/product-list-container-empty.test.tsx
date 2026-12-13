/**
 * ProductListContainer empty state, texts (first-time guidance, stage 5: G4)
 *
 * With no filters and no products at all (total 0) the empty list says the store has no products yet
 * (new title and description). With a filter (search, status or sort) and no results, or when the
 * page is empty but the store has products, the texts are the ones of always. The key
 * `products.ui.noProducts` is not changed (product-data-table also uses it).
 * Real: intl (es), nuqs testing adapter, EmptyState. Replaced: CreateProductForm and the row / header.
 */

import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, mock } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

mock.module('@/features/products/components/create-form/create-product-form', () => ({
  CreateProductForm: (props: { trigger: React.ReactNode }) => <div data-testid="create-product-form">{props.trigger}</div>,
}));
mock.module('@/features/products/components/product-card-row', () => ({ ProductCardRow: () => null }));
mock.module('@/features/products/components/product-list-column-header', () => ({ ProductListColumnHeader: () => null }));

const { ProductListContainer } = await import('@/features/products/components/product-list-container');

afterEach(cleanup);

function setup(options: { total: number; filters?: Record<string, string>; canCreate?: boolean }) {
  return render(
    <ProductListContainer
      products={[]}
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

const ui = es.products.ui;

describe('ProductListContainer empty state texts', () => {
  it('no filters and total 0: the new title and description, and the create button', () => {
    setup({ total: 0 });
    expect(screen.getByText(ui.noProductsFirstTitle)).toBeTruthy();
    expect(screen.getByText(ui.noProductsFirstDescription)).toBeTruthy();
    expect(screen.queryByText(ui.noProducts)).toBeNull();
    expect(screen.queryByText(ui.noProductsDescription)).toBeNull();
    expect(screen.getByRole('button', { name: es.store.toolbar.createProduct })).toBeTruthy();
  });

  it('no filters, total 0 and no create permission: the new text but no button', () => {
    setup({ total: 0, canCreate: false });
    expect(screen.getByText(ui.noProductsFirstTitle)).toBeTruthy();
    expect(screen.queryByTestId('create-product-form')).toBeNull();
  });

  it.each([
    ['search', { search: 'remera' }],
    ['status', { status: 'ACTIVE' }],
  ])('a %s filter with no results: the text of always, and not the new one', (_name, filters) => {
    setup({ total: 0, filters });
    expect(screen.getByText(ui.noProducts)).toBeTruthy();
    expect(screen.getByText(es.products.list.noResultsFiltered)).toBeTruthy();
    expect(screen.queryByText(ui.noProductsFirstTitle)).toBeNull();
    expect(screen.queryByText(ui.noProductsFirstDescription)).toBeNull();
  });

  it('a sort other than the default also counts as a filter: the text of always', () => {
    setup({ total: 0, filters: { sort: 'name-asc' } });
    expect(screen.getByText(ui.noProducts)).toBeTruthy();
    expect(screen.queryByText(ui.noProductsFirstTitle)).toBeNull();
  });

  it('an empty page of a store that has products (total > 0): the text of always', () => {
    setup({ total: 12 });
    expect(screen.getByText(ui.noProducts)).toBeTruthy();
    expect(screen.getByText(ui.noProductsDescription)).toBeTruthy();
    expect(screen.queryByText(ui.noProductsFirstTitle)).toBeNull();
  });

  it('the key products.ui.noProducts keeps its text in es and en (product-data-table uses it)', () => {
    expect(es.products.ui.noProducts).toBe('No se encontraron productos');
    expect(en.products.ui.noProducts).toBe('No products found');
  });

  it('the new texts exist in es and en, and are different from the old ones', () => {
    for (const messages of [es, en]) {
      expect(messages.products.ui.noProductsFirstTitle.trim().length).toBeGreaterThan(0);
      expect(messages.products.ui.noProductsFirstDescription.trim().length).toBeGreaterThan(0);
      expect(messages.products.ui.noProductsFirstTitle).not.toBe(messages.products.ui.noProducts);
      expect(messages.products.ui.noProductsFirstDescription).not.toBe(messages.products.ui.noProductsDescription);
    }
  });
});
