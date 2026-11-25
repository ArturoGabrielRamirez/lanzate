/**
 * Batches page ("Lotes") components
 *
 * ExpiryListSwitcher: the filter row switches between the tracked and the untracked list with a
 * ToggleGroup, and one search box filters whichever list is on (the tracked one on the client, the
 * untracked one through `?q=` on the server). ExpiryTrackedSection: rows, archived tag, the
 * "add batch" dialog, and a product with nothing to show inside starting folded.
 * ExpiryUntrackedPanel: "all tracked" message or the frame of the list.
 *
 * Rendered with the real Spanish messages and nuqs' testing adapter (render-with-intl).
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, cleanup, fireEvent, waitFor } from '@/__tests__/helpers/render-with-intl';
import type { TrackedProductRow } from '@/features/product-expiry/types';

mock.module('@/features/product-expiry/actions/handle-update-expiry-alert-days.action', () => ({
  handleUpdateExpiryAlertDaysAction: async () => ({ hasError: false }),
}));

mock.module('@/features/product-expiry/components/batch-row-actions', () => ({
  BatchRowActions: () => <div data-testid="batch-row-actions" />,
}));

mock.module('@/features/product-expiry/components/recent-reports-dialog', () => ({
  RecentReportsDialog: () => <div data-testid="recent-reports" />,
}));

mock.module('@/features/product-expiry/components/create-batch-dialog', () => ({
  CreateBatchDialog: ({ open, productId }: { open: boolean; productId: string }) =>
    open ? (
      <div data-testid="create-batch-dialog" data-product-id={productId}>
        dialog
      </div>
    ) : null,
}));

const { ExpiryTrackedSection } = await import('@/features/product-expiry/components/expiry-tracked-section');
const { ExpiryUntrackedPanel } = await import('@/features/product-expiry/components/expiry-untracked-panel');
const { ExpiryListSwitcher } = await import('@/features/product-expiry/components/expiry-list-switcher');

afterEach(() => {
  cleanup();
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeTrackedProduct(overrides: Partial<TrackedProductRow> = {}): TrackedProductRow {
  const id = overrides.id ?? 'prod-1';
  return {
    id,
    name: 'Leche',
    status: 'ACTIVE',
    activeBatchCount: 1,
    worstStatus: 'OK',
    expiryAlertDaysOverride: null,
    stockGaps: [],
    variants: [],
    batches: [
      {
        id: `batch-${id}`,
        storeId: 'store-1',
        productId: id,
        variantId: null,
        branchId: 'branch-1',
        batchCode: 'LOT-A',
        quantity: 10,
        expiryDate: new Date('2026-12-31'),
        receivedAt: new Date('2026-01-01'),
        holdStatus: null,
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-01'),
        branchName: 'Sucursal Norte',
        expiryStatus: 'OK' as const,
        product: { id, name: 'Leche', storeId: 'store-1', variants: [] },
        variant: null,
        branch: { id: 'branch-1', name: 'Sucursal Norte' },
        adjustments: [],
      },
    ] as unknown as TrackedProductRow['batches'],
    ...overrides,
  };
}

const sectionProps = { storeId: 'store-1', subdomain: 'mystore', isOwnerOrAdmin: false, canManageStock: false };

const switcherProps = {
  ...sectionProps,
  pendingCount: 0,
  untrackedCount: 3,
  untrackedList: <div data-testid="untracked-list">lista sin seguimiento</div>,
};

/** The expand/collapse arrow of a product row. */
function expandButtonOf(productId: string) {
  return document.querySelector(`[aria-controls="batches-${productId}"]`) as HTMLElement;
}

// ─── ExpiryTrackedSection ─────────────────────────────────────────────────────

describe('ExpiryTrackedSection', () => {
  it('renders the empty state when there is no tracked product', () => {
    render(<ExpiryTrackedSection products={[]} {...sectionProps} />);

    expect(screen.getByTestId('expiry-tracked-empty').textContent).toContain(
      'No hay productos con seguimiento de vencimientos registrados.',
    );
  });

  it('renders a row for each tracked product', () => {
    const { container } = render(
      <ExpiryTrackedSection
        products={[makeTrackedProduct({ id: 'prod-1', name: 'Leche' }), makeTrackedProduct({ id: 'prod-2', name: 'Yogur' })]}
        {...sectionProps}
      />,
    );

    expect(container.textContent).toContain('Leche');
    expect(container.textContent).toContain('Yogur');
  });

  it('filters by the search it gets, ignoring case and surrounding spaces', () => {
    const { container } = render(
      <ExpiryTrackedSection
        products={[makeTrackedProduct({ id: 'prod-1', name: 'Leche' }), makeTrackedProduct({ id: 'prod-2', name: 'Yogur' })]}
        {...sectionProps}
        filters={{ search: '  YOG ' }}
      />,
    );

    expect(container.textContent).toContain('Yogur');
    expect(container.textContent).not.toContain('Leche');
  });

  it('says no product matches when the search leaves nothing', () => {
    render(<ExpiryTrackedSection products={[makeTrackedProduct()]} {...sectionProps} filters={{ search: 'queso' }} />);

    expect(screen.getByTestId('expiry-tracked-empty').textContent).toContain('No hay productos que coincidan con la búsqueda o los filtros.');
  });

  // An archived product's lots stay listed with its status as a tag (sales-bajo-archived-product-lots.md)
  it('tags an archived product and not an active one', () => {
    const { container } = render(
      <ExpiryTrackedSection
        products={[
          makeTrackedProduct({ id: 'prod-1', name: 'Leche', status: 'ARCHIVED' }),
          makeTrackedProduct({ id: 'prod-2', name: 'Yogur', status: 'ACTIVE' }),
        ]}
        {...sectionProps}
      />,
    );

    expect(container.textContent?.match(/Archivado/g) ?? []).toHaveLength(1);
    expect(container.textContent).not.toContain('Activo');
  });

  it('opens CreateBatchDialog with the product when "Agregar lote" is clicked', () => {
    render(<ExpiryTrackedSection products={[makeTrackedProduct({ id: 'prod-99', name: 'Queso' })]} {...sectionProps} />);

    expect(screen.queryByTestId('create-batch-dialog')).toBeNull();
    fireEvent.click(screen.getByTestId('add-batch-btn-prod-99'));

    expect(screen.getByTestId('create-batch-dialog').getAttribute('data-product-id')).toBe('prod-99');
  });

  it('starts a product with lots unfolded', () => {
    render(<ExpiryTrackedSection products={[makeTrackedProduct({ id: 'with-lots' })]} {...sectionProps} />);

    expect(expandButtonOf('with-lots').getAttribute('aria-expanded')).toBe('true');
  });

  it('starts a product without lots folded, and it still unfolds', () => {
    render(
      <ExpiryTrackedSection
        products={[makeTrackedProduct({ id: 'no-lots', activeBatchCount: 0, batches: [] })]}
        {...sectionProps}
      />,
    );

    const toggle = expandButtonOf('no-lots');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggle);
    expect(expandButtonOf('no-lots').getAttribute('aria-expanded')).toBe('true');
  });

  // The gap warning lives inside the panel: a product with stock but no lots needs it in view
  it('starts a product without lots but with a stock ↔ lots gap unfolded', () => {
    const gap = {
      productId: 'gap',
      variantId: 'v-1',
      branchId: 'branch-1',
      branchName: 'Sucursal Norte',
      stock: 5,
      lots: 0,
      variantLabel: null,
    };
    render(
      <ExpiryTrackedSection
        products={[makeTrackedProduct({ id: 'gap', activeBatchCount: 0, batches: [], stockGaps: [gap] })]}
        {...sectionProps}
      />,
    );

    expect(expandButtonOf('gap').getAttribute('aria-expanded')).toBe('true');
  });
});

// ─── ExpiryUntrackedPanel ─────────────────────────────────────────────────────

describe('ExpiryUntrackedPanel', () => {
  it('says every product is tracked when there is none left, without the list', () => {
    render(
      <ExpiryUntrackedPanel count={0}>
        <div data-testid="fetcher-content" />
      </ExpiryUntrackedPanel>,
    );

    expect(screen.getByTestId('all-tracked-message').textContent).toContain(
      'Todos los productos tienen seguimiento de vencimientos.',
    );
    expect(screen.queryByTestId('fetcher-content')).toBeNull();
  });

  it('renders the list when there are untracked products', () => {
    render(
      <ExpiryUntrackedPanel count={3}>
        <div data-testid="fetcher-content">lista de productos</div>
      </ExpiryUntrackedPanel>,
    );

    expect(screen.getByTestId('fetcher-content')).toBeDefined();
  });
});

// ─── ExpiryListSwitcher ───────────────────────────────────────────────────────

describe('ExpiryListSwitcher', () => {
  const products = [makeTrackedProduct({ id: 'prod-1', name: 'Leche' }), makeTrackedProduct({ id: 'prod-2', name: 'Yogur' })];

  it('shows the tracked list by default, with both options and their counts', () => {
    const { container } = render(<ExpiryListSwitcher trackedProducts={products} {...switcherProps} />);

    const tracked = screen.getByRole('button', { name: /Con seguimiento \(2\)/ });
    const untracked = screen.getByRole('button', { name: /Sin seguimiento \(3\)/ });
    expect(tracked.getAttribute('aria-pressed')).toBe('true');
    expect(untracked.getAttribute('aria-pressed')).toBe('false');
    expect(container.textContent).toContain('Leche');
    expect(screen.queryByTestId('untracked-list')).toBeNull();
  });

  it('shows the untracked list when the URL says so', () => {
    const { container } = render(<ExpiryListSwitcher trackedProducts={products} {...switcherProps} />, {
      nuqs: { searchParams: { view: 'untracked' } },
    });

    expect(screen.getByTestId('untracked-list')).toBeDefined();
    expect(container.textContent).not.toContain('Leche');
  });

  it('switches to the untracked list with a server render, taking the typed search along', async () => {
    const urls: string[] = [];
    render(<ExpiryListSwitcher trackedProducts={products} {...switcherProps} />, {
      nuqs: { onUrlUpdate: ({ queryString }) => urls.push(queryString), hasMemory: true },
    });

    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar producto' }), { target: { value: 'yog' } });
    fireEvent.click(screen.getByRole('button', { name: /Sin seguimiento/ }));

    await waitFor(() => {
      expect(urls.at(-1)).toBe('?view=untracked&q=yog');
      expect(screen.getByTestId('untracked-list')).toBeDefined();
    });
  });

  it('filters the tracked list by the lot status of the URL and counts it as a filter', () => {
    render(<ExpiryListSwitcher trackedProducts={products} {...switcherProps} />, {
      nuqs: { searchParams: { status: 'EXPIRED' } },
    });

    expect(screen.getByTestId('expiry-tracked-empty')).toBeDefined();
    expect(screen.getByText('1 filtro activo')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Abrir filtros' }).textContent).toContain('1');
  });

  it('offers the Filters button only in the tracked view', () => {
    render(<ExpiryListSwitcher trackedProducts={products} {...switcherProps} />, {
      nuqs: { searchParams: { view: 'untracked', status: 'EXPIRED' } },
    });

    expect(screen.queryByRole('button', { name: 'Abrir filtros' })).toBeNull();
    // The tracked filters stay in the URL but do not count in the untracked view
    expect(screen.queryByText(/filtros? activos?/)).toBeNull();
  });

  it('filters the tracked list as the user types, before the URL is written', () => {
    const { container } = render(<ExpiryListSwitcher trackedProducts={products} {...switcherProps} />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar producto' }), { target: { value: 'yog' } });

    expect(container.textContent).toContain('Yogur');
    expect(container.textContent).not.toContain('Leche');
  });

  it('keeps the search from the URL when coming back to the tracked list', () => {
    const { container } = render(<ExpiryListSwitcher trackedProducts={products} {...switcherProps} />, {
      nuqs: { searchParams: { view: 'untracked', q: 'lec' } },
    });

    fireEvent.click(screen.getByRole('button', { name: /Con seguimiento/ }));

    expect((screen.getByRole('textbox', { name: 'Buscar producto' }) as HTMLInputElement).value).toBe('lec');
    expect(container.textContent).toContain('Leche');
    expect(container.textContent).not.toContain('Yogur');
  });

  it('shows a loading line while the untracked list has not arrived from the server yet', () => {
    render(<ExpiryListSwitcher trackedProducts={products} {...switcherProps} untrackedList={null} />, {
      nuqs: { searchParams: { view: 'untracked' } },
    });

    expect(screen.getByText('Cargando…')).toBeDefined();
  });
});
