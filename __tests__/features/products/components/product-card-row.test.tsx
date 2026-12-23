/**
 * ProductCardRow Tests
 *
 * The pencils to change the price and the stock from the products list. In a simple product (one
 * variant without attributes) they are in the row itself, since its price and its stock are the
 * variant's. With variants the row shows a "from" price and a sum, so it has no pencil: each
 * variant line (inside the part that unfolds, which is in the page even folded) has its own. The
 * price pencil needs `canEdit` and the stock one `canManageStock` (and a variant that counts its
 * stock).
 *
 * The stock of a simple product is drawn twice: in the column of a computer and in the tile of the
 * part that unfolds, which is what a phone shows; the page hides one of them.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }));
mock.module('@/features/products/actions/delete-product.action', () => ({ deleteProductAction: async () => ({ hasError: false }) }));
mock.module('@/features/products/actions/duplicate-product.action', () => ({ duplicateProductAction: async () => ({ hasError: false }) }));
mock.module('@/features/products/actions/update-variant-price.action', () => ({ updateVariantPriceAction: async () => ({ hasError: false }) }));
mock.module('@/features/products/actions/adjust-inventory.action', () => ({ adjustInventoryAction: async () => ({ hasError: false }) }));
mock.module('@/features/stores/actions/get-branches.action', () => ({
  getBranchesAction: async () => ({ hasError: false, payload: { data: [] } }),
}));
mock.module('@/features/products/components/edit-form/edit-product-form', () => ({ EditProductForm: () => null }));
mock.module('@/features/products/components/inventory/transfer-stock-dialog', () => ({
  TransferStockDialog: ({ trigger }: { trigger?: React.ReactNode }) => <>{trigger}</>,
}));

const { ProductCardRow } = await import('@/features/products/components/product-card-row');

afterEach(cleanup);

function makeVariant(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    sku: `SKU-${id}`,
    price: 100,
    trackInventory: true,
    totalStock: 5,
    inventory: [{ branchId: 'b1', branchName: 'Principal', quantity: 5, lowStockThreshold: 10, branchDeletedAt: null }],
    attributeValues: [],
    ...overrides,
  };
}

function makeProduct(variants: unknown[], overrides: Record<string, unknown> = {}) {
  return {
    id: 'p1',
    name: 'Producto',
    brand: null,
    status: 'ACTIVE',
    images: [],
    trackInventory: true,
    tracksExpiry: false,
    variants,
    ...overrides,
  } as never;
}

function renderRow(product: never, permissions: { canEdit?: boolean; canManageStock?: boolean } = {}) {
  return render(
    <ProductCardRow
      product={product}
      isSelected={false}
      onToggleSelect={() => {}}
      subdomain="shop"
      storeId="s1"
      canEdit={permissions.canEdit ?? true}
      canManageStock={permissions.canManageStock ?? true}
    />,
  );
}

const pricePencil = () => screen.queryAllByRole('button', { name: 'Editar precio' });
const stockPencil = () => screen.queryAllByRole('button', { name: 'Ajustar stock' });

describe('ProductCardRow pencils', () => {
  it('has a price pencil and the stock pencils in the row of a simple product', () => {
    renderRow(makeProduct([makeVariant('v1')]));

    expect(pricePencil().length).toBe(1);
    expect(stockPencil().length).toBe(2);
  });

  it('has the pencils only in each variant line, none in the row, for a product with variants', () => {
    renderRow(makeProduct([makeVariant('v1', { attributeValues: [{ value: 'M', attribute: { name: 'Talle', type: 'TEXT' } }] }), makeVariant('v2', { attributeValues: [{ value: 'L', attribute: { name: 'Talle', type: 'TEXT' } }] })]));

    // Two variants, two pencils each: if the row (the "from" price and the sum) had its own there would be three
    expect(pricePencil().length).toBe(2);
    expect(stockPencil().length).toBe(2);
  });

  it('has no price pencil without permission to edit, nor stock pencil without permission over the stock', () => {
    renderRow(makeProduct([makeVariant('v1')]), { canEdit: false, canManageStock: false });

    expect(pricePencil().length).toBe(0);
    expect(stockPencil().length).toBe(0);
  });

  it('has no stock pencil for an unlimited product, but keeps the price one', () => {
    renderRow(makeProduct([makeVariant('v1')], { trackInventory: false }));

    expect(pricePencil().length).toBe(1);
    expect(stockPencil().length).toBe(0);
  });

  it('says how many variants the stock total leaves out when only some of them count their stock', () => {
    const talle = (value: string) => [{ value, attribute: { name: 'Talle', type: 'TEXT' } }];
    renderRow(makeProduct([
      makeVariant('v1', { attributeValues: talle('S') }),
      makeVariant('v2', { attributeValues: talle('M'), trackInventory: false }),
      makeVariant('v3', { attributeValues: talle('L'), trackInventory: false }),
    ]));

    expect(screen.getAllByText('+ 2 ilimitadas').length).toBeGreaterThan(0);
    expect(screen.getAllByText('5 uds.').length).toBeGreaterThan(0);
  });

  it('adds nothing when all the variants count their stock, or none does', () => {
    const talle = (value: string) => [{ value, attribute: { name: 'Talle', type: 'TEXT' } }];
    renderRow(makeProduct([makeVariant('v1', { attributeValues: talle('S') }), makeVariant('v2', { attributeValues: talle('M') })]));
    expect(screen.queryByText(/ilimitada/)).toBeNull();
    cleanup();

    renderRow(makeProduct([makeVariant('v1', { attributeValues: talle('S') }), makeVariant('v2', { attributeValues: talle('M') })], { trackInventory: false }));
    expect(screen.queryByText(/\+ \d+ ilimitada/)).toBeNull();
  });

  it('keeps the stock pencil for a product with expiry (it leads to the batches)', () => {
    renderRow(makeProduct([makeVariant('v1')], { tracksExpiry: true }));

    expect(stockPencil().length).toBe(2);
  });
});

describe('ProductCardRow variants title (stage 4: it keeps its own title)', () => {
  const talle = (value: string) => [{ value, attribute: { name: 'Talle', type: 'TEXT' } }];

  it('the part that unfolds says "Variantes del producto · N", not the detail title', () => {
    renderRow(makeProduct([makeVariant('v1', { attributeValues: talle('S') }), makeVariant('v2', { attributeValues: talle('M') })]));

    expect(screen.getByText('Variantes del producto · 2')).toBeTruthy();
    expect(screen.queryByText(/lo que se vende/)).toBeNull();
  });
});
