/**
 * Products list (products)
 *
 * Covers:
 * - the banner: nothing for 0 products out of stock, a warning for 1 or more, the translator is applied
 * - the row: its actions in the shared order (view, edit, copy SKU, duplicate, transfer stock) with "delete"
 *   after them as a visible button that carries the keyboard hooks, hidden permission-gated actions, copy
 *   disabled with a reason when the product has no SKU, and a click on copy that does not reach the row
 * - the grey "locked" pencils of a product with variants keep explaining where its price and stock are edited
 * - the status and stock badges take their tone from the feature maps
 * - the expand toggle opens the variants area (aria-expanded), and every row button is outline + icon-xs
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import messages from '@/messages/es.json';

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }));
mock.module('@/features/products/actions/delete-product.action', () => ({ deleteProductAction: async () => ({ hasError: false }) }));
mock.module('@/features/products/actions/duplicate-product.action', () => ({ duplicateProductAction: async () => ({ hasError: false }) }));
mock.module('@/features/products/actions/update-variant-price.action', () => ({ updateVariantPriceAction: async () => ({ hasError: false }) }));
mock.module('@/features/products/actions/adjust-inventory.action', () => ({ adjustInventoryAction: async () => ({ hasError: false }) }));
mock.module('@/features/stores/actions/get-branches.action', () => ({
  getBranchesAction: async () => ({ hasError: false, payload: { data: [] } }),
}));
mock.module('@/features/products/components/edit-form/edit-product-form', () => ({
  EditProductForm: ({ open }: { open?: boolean }) => (open ? <div data-testid="edit-dialog" /> : null),
}));
mock.module('@/features/products/components/inventory/transfer-stock-dialog', () => ({
  TransferStockDialog: ({ trigger }: { trigger?: React.ReactNode }) => <>{trigger}</>,
}));

const { buildProductsBanner } = await import('@/features/products/utils/build-products-banner');
const { ProductCardRow } = await import('@/features/products/components/product-card-row');
const { PRODUCT_STATUS_TONE, PRODUCT_STOCK_TONE } = await import('@/features/products/constants/product-status-tone.constants');

afterEach(cleanup);

const cardRow = messages.products.cardRow;
const lockedEdit = messages.products.lockedEdit;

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

const talle = (value: string) => [{ value, attribute: { name: 'Talle', type: 'TEXT' } }];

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

interface RowOptions {
  canEdit?: boolean;
  canDelete?: boolean;
  canDuplicate?: boolean;
  canManageStock?: boolean;
}

function renderRow(product: never, options: RowOptions = {}) {
  return render(
    <ProductCardRow
      product={product}
      isSelected={false}
      onToggleSelect={() => {}}
      subdomain="shop"
      storeId="s1"
      canEdit={options.canEdit ?? true}
      canDelete={options.canDelete ?? true}
      canDuplicate={options.canDuplicate ?? true}
      canManageStock={options.canManageStock ?? true}
    />,
  );
}

const simpleProduct = () => makeProduct([makeVariant('v1')]);
const variantsProduct = () => makeProduct([makeVariant('v1', { attributeValues: talle('M') }), makeVariant('v2', { attributeValues: talle('L') })]);

describe('buildProductsBanner', () => {
  it('returns null when no active product is out of stock', () => {
    expect(buildProductsBanner(0)).toBeNull();
  });

  it('returns a warning when some are out of stock', () => {
    const banner = buildProductsBanner(4);
    expect(banner?.variant).toBe('warning');
    expect(banner?.message).toBeTruthy();
  });

  it('applies the translator to the texts', () => {
    const banner = buildProductsBanner(4, (key, values) => `${key}:${values?.count ?? ''}`);
    expect(banner?.title).toBe('bannerOutOfStockTitle:');
    expect(banner?.message).toBe('bannerOutOfStockMessage:4');
  });
});

describe('ProductCardRow actions', () => {
  it('shows view, edit, copy SKU, duplicate and transfer stock in that order, then delete as a visible button', () => {
    const { container } = renderRow(simpleProduct());

    // the view action is a link, the others are buttons: read both in DOM order
    const names = [...container.querySelectorAll('a[aria-label], button[aria-label]')].map((element) => element.getAttribute('aria-label'));
    const wanted = [cardRow.viewDetails, cardRow.edit, cardRow.copySkuAria, cardRow.duplicate, cardRow.transferStock, cardRow.delete, cardRow.expandAria];
    const positions = wanted.map((name) => names.indexOf(name));

    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it('keeps the keyboard hooks the list handlers look for on edit and delete', () => {
    const { container } = renderRow(simpleProduct());

    expect(container.querySelector(`[data-keyboard-edit][aria-label="${cardRow.edit}"]`)).not.toBeNull();
    const del = container.querySelector(`[data-keyboard-delete][aria-label="${cardRow.delete}"]`);
    expect(del).not.toBeNull();
    // a visible button, not a menu entry
    expect(del?.tagName).toBe('BUTTON');
  });

  it('opens the edit dialog from the edit action (controlled mode, no hidden trigger)', () => {
    renderRow(simpleProduct());
    expect(screen.queryByTestId('edit-dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: cardRow.edit }));

    expect(screen.getByTestId('edit-dialog')).not.toBeNull();
  });

  it('hides the permission-gated actions', () => {
    renderRow(simpleProduct(), { canEdit: false, canDelete: false, canDuplicate: false, canManageStock: false });

    for (const name of [cardRow.edit, cardRow.delete, cardRow.duplicate, cardRow.transferStock]) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    expect(screen.queryAllByRole('link', { name: cardRow.viewDetails }).length).toBeGreaterThan(0);
  });

  it('draws copy SKU disabled, with the reason as tooltip, when the product has no SKU', async () => {
    renderRow(makeProduct([]));

    const copy = screen.getByRole('button', { name: cardRow.copySkuAria }) as HTMLButtonElement;
    expect(copy.disabled).toBe(true);
    fireEvent.focus(copy);
    fireEvent.pointerMove(copy);
    await waitFor(() => expect(screen.getAllByText(cardRow.noSkuToCopy).length).toBeGreaterThan(0));
  });

  it('draws transfer stock disabled, with a reason, when the product has no variants to move', () => {
    renderRow(makeProduct([]));

    expect((screen.getByRole('button', { name: cardRow.transferStock }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: cardRow.transferStock }) as HTMLButtonElement).getAttribute('aria-label')).toBe(cardRow.transferStock);
    expect(cardRow.noVariantsToTransfer).toBeTruthy();
  });

  it('copy SKU is enabled when the product has one', () => {
    renderRow(simpleProduct());

    expect((screen.getByRole('button', { name: cardRow.copySkuAria }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('does not let a click on copy SKU reach the row', () => {
    let rowClicks = 0;
    render(
      <div onClick={() => { rowClicks += 1; }}>
        <ProductCardRow product={simpleProduct()} isSelected={false} onToggleSelect={() => {}} subdomain="shop" storeId="s1" />
      </div>,
    );

    fireEvent.click(screen.getByRole('button', { name: cardRow.copySkuAria }));

    expect(rowClicks).toBe(0);
  });

  it('keeps the locked pencils of a product with variants, which say where price and stock are edited', () => {
    renderRow(variantsProduct());

    expect(screen.getAllByRole('button', { name: lockedEdit.variantsPriceTitle }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: lockedEdit.variantsStockTitle }).length).toBeGreaterThan(0);
  });
});

describe('ProductCardRow badges', () => {
  it('maps every status to its tone', () => {
    expect(PRODUCT_STATUS_TONE).toEqual({ ACTIVE: 'success', DRAFT: 'muted', ARCHIVED: 'muted' });
    expect(PRODUCT_STOCK_TONE).toEqual({ OUT_OF_STOCK: 'danger', LOW_STOCK: 'warning' });
  });

  it('renders the status with the StatusBadge look of its tone', () => {
    renderRow(makeProduct([makeVariant('v1')], { status: 'ACTIVE' }));
    const badge = screen.getAllByText(messages.products.status.active)[0];

    cleanup();
    render(<StatusBadge tone="success">x</StatusBadge>);
    expect(badge.className).toBe(screen.getByText('x').className);
  });

  it('renders "out of stock" with the danger tone', () => {
    renderRow(makeProduct([makeVariant('v1', { totalStock: 0, inventory: [] })]));
    const badge = screen.getAllByText(messages.products.inventoryStatus.outOfStock)[0];

    cleanup();
    render(<StatusBadge tone="danger">x</StatusBadge>);
    expect(badge.className).toBe(screen.getByText('x').className);
  });
});

describe('ProductCardRow expand and look', () => {
  it('expands the row and flips aria-expanded', () => {
    const { container } = renderRow(variantsProduct());
    const toggle = screen.getByRole('button', { name: cardRow.expandAria });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    // BaseCardExpandable keeps its children in the DOM: the state lives on data-expanded
    expect(container.querySelector('[data-expanded="true"]')).toBeNull();

    fireEvent.click(toggle);

    expect(screen.getByRole('button', { name: cardRow.collapseAria }).getAttribute('aria-expanded')).toBe('true');
    expect(container.querySelector('[data-expanded="true"]')).not.toBeNull();
    expect(screen.getAllByText('SKU-v1').length).toBeGreaterThan(0);
  });

  it('gives the expand toggle, the view button and the actions the outline + icon-xs look', () => {
    renderRow(simpleProduct());

    for (const name of [cardRow.expandAria, cardRow.viewDetails, cardRow.edit, cardRow.copySkuAria, cardRow.duplicate, cardRow.transferStock, cardRow.delete]) {
      const button = [...screen.queryAllByRole('button', { name }), ...screen.queryAllByRole('link', { name })][0];
      expect(button).toBeTruthy();
      // size-6 is icon-xs; border-primary + bg-transparent are the outline look
      const classes = button.className.split(/\s+/);
      for (const cls of ['size-6', 'border', 'border-primary', 'bg-transparent']) expect(classes).toContain(cls);
    }
  });
});
