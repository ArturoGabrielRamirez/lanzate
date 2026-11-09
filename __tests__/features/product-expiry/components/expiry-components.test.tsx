/**
 * Expiry Components Tests
 *
 * Tests for ExpiryTrackedSection and ExpiryUntrackedPanel components.
 * CreateBatchDialog and nuqs are mocked to keep tests isolated.
 */

import { render, fireEvent } from '@testing-library/react';
import { describe, it, expect, mock } from 'bun:test';

// ─── Module mocks (must be before imports) ───────────────────────────────────

mock.module('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

mock.module('nuqs', () => ({
  parseAsString: {
    withDefault: () => ({ withOptions: () => {} }),
  },
  useQueryState: () => ['', () => {}],
}));

mock.module('@/features/product-expiry/actions/handle-update-expiry-alert-days.action', () => ({
  handleUpdateExpiryAlertDaysAction: async () => ({ hasError: false }),
}));

mock.module('@/features/product-expiry/components/batch-row-actions', () => ({
  BatchRowActions: () => <div data-testid="batch-row-actions" />,
}));

mock.module('@/features/product-expiry/components/create-batch-dialog', () => ({
  CreateBatchDialog: ({
    open,
    productId,
  }: {
    open: boolean;
    productId: string;
    onOpenChange: (v: boolean) => void;
    storeId: string;
    subdomain: string;
  }) =>
    open ? (
      <div data-testid="create-batch-dialog" data-product-id={productId}>
        dialog
      </div>
    ) : null,
}));

mock.module('@/features/shadcn/components/ui/collapsible', () => ({
  Collapsible: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="collapsible">{children}</div>
  ),
  CollapsibleTrigger: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => (
    <button type="button" data-testid="collapsible-trigger" className={className}>
      {children}
    </button>
  ),
  CollapsibleContent: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="collapsible-content">{children}</div>
  ),
}));

mock.module('@/features/global/components/form', () => ({
  InputField: ({ placeholder }: { placeholder?: string; [key: string]: unknown }) => (
    <input data-testid="search-input" placeholder={placeholder} />
  ),
}));

// Mock @/i18n/navigation Link to render as a plain anchor element
mock.module('@/i18n/navigation', () => ({
  Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>{children}</a>
  ),
}));

// ─── Component imports (after mocks) ─────────────────────────────────────────

import { ExpiryTrackedSection } from '@/features/product-expiry/components/expiry-tracked-section';
import { ExpiryUntrackedPanel } from '@/features/product-expiry/components/expiry-untracked-panel';
import type { TrackedProductRow } from '@/features/product-expiry/types';

// ─── Test helpers ─────────────────────────────────────────────────────────────

function makeTrackedProduct(overrides: Partial<TrackedProductRow> = {}): TrackedProductRow {
  return {
    id: 'prod-1',
    name: 'Leche',
    status: 'ACTIVE',
    activeBatchCount: 1,
    worstStatus: 'OK',
    expiryAlertDaysOverride: null,
    stockGaps: [],
    variants: [],
    batches: [
      {
        id: 'batch-1',
        storeId: 'store-1',
        productId: 'prod-1',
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
        product: { id: 'prod-1', name: 'Leche', storeId: 'store-1', variants: [] },
        variant: null,
        branch: { id: 'branch-1', name: 'Sucursal Norte' },
        adjustments: [],
      },
    ] as unknown as TrackedProductRow['batches'],
    ...overrides,
  };
}

// ─── ExpiryTrackedSection tests ───────────────────────────────────────────────

describe('ExpiryTrackedSection', () => {
  it('renders empty state message when products array is empty', () => {
    const { container } = render(
      <ExpiryTrackedSection products={[]} storeId="store-1" subdomain="mystore" isOwnerOrAdmin={false} canManageStock={false} />,
    );

    const emptyEl = container.querySelector('[data-testid="expiry-tracked-empty"]');
    expect(emptyEl).toBeTruthy();
  });

  it('renders a row for each tracked product', () => {
    const products = [
      makeTrackedProduct({ id: 'prod-1', name: 'Leche' }),
      makeTrackedProduct({ id: 'prod-2', name: 'Yogur' }),
    ];

    const { container } = render(
      <ExpiryTrackedSection products={products} storeId="store-1" subdomain="mystore" isOwnerOrAdmin={false} canManageStock={false} />,
    );

    expect(container.textContent).toContain('Leche');
    expect(container.textContent).toContain('Yogur');
  });

  // An archived product's lots stay listed with its status as a tag (sales-bajo-archived-product-lots.md)
  it('tags an archived product and not an active one', () => {
    const products = [
      makeTrackedProduct({ id: 'prod-1', name: 'Leche', status: 'ARCHIVED' }),
      makeTrackedProduct({ id: 'prod-2', name: 'Yogur', status: 'ACTIVE' }),
    ];

    const { container } = render(
      <ExpiryTrackedSection products={products} storeId="store-1" subdomain="mystore" isOwnerOrAdmin={false} canManageStock={false} />,
    );

    // useTranslations is mocked to return the key: the tag is the product status label
    const tags = container.textContent?.match(/products\.status\.[a-z]+/g) ?? [];
    expect(tags).toEqual(['products.status.archived']);
  });

  it('opens CreateBatchDialog with correct productId when [+ Lote] is clicked', () => {
    const product = makeTrackedProduct({ id: 'prod-99', name: 'Queso' });

    const { container } = render(
      <ExpiryTrackedSection products={[product]} storeId="store-1" subdomain="mystore" isOwnerOrAdmin={false} canManageStock={false} />,
    );

    expect(container.querySelector('[data-testid="create-batch-dialog"]')).toBeNull();

    const addBatchBtn = container.querySelector('[data-testid="add-batch-btn-prod-99"]') as HTMLElement;
    expect(addBatchBtn).toBeTruthy();
    fireEvent.click(addBatchBtn);

    const dialog = container.querySelector('[data-testid="create-batch-dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog?.getAttribute('data-product-id')).toBe('prod-99');
  });
});

// ─── ExpiryUntrackedPanel tests ───────────────────────────────────────────────

describe('ExpiryUntrackedPanel', () => {
  it('renders static "all tracked" message when count is 0', () => {
    const { container } = render(
      <ExpiryUntrackedPanel count={0}>
        <div />
      </ExpiryUntrackedPanel>,
    );

    const msg = container.querySelector('[data-testid="all-tracked-message"]');
    expect(msg).toBeTruthy();
    expect(container.querySelector('[data-testid="collapsible"]')).toBeNull();
  });

  it('renders collapsible with count badge and children when count > 0', () => {
    const { container } = render(
      <ExpiryUntrackedPanel count={3}>
        <div data-testid="fetcher-content">lista de productos</div>
      </ExpiryUntrackedPanel>,
    );

    expect(container.querySelector('[data-testid="collapsible"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="collapsible-trigger"]')).toBeTruthy();
    expect(container.textContent).toContain('3');
    expect(container.querySelector('[data-testid="fetcher-content"]')).toBeTruthy();
  });
});
