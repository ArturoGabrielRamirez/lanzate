/**
 * BatchTable Tests
 *
 * The batches are the same industrial table as the other lists: a column header and one row per
 * batch. On a phone the columns do not fit, so the data of the batch goes under its code.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';
import type { ProductBatchRow } from '@/features/product-expiry/types';

mock.module('@/features/product-expiry/components/batch-row-actions', () => ({
  BatchRowActions: () => <button type="button">Acciones del lote</button>,
}));

const { BatchTable } = await import('@/features/product-expiry/components/batch-table');

const originalWidth = window.innerWidth;

afterEach(() => {
  cleanup();
  window.innerWidth = originalWidth;
});

const batch = {
  id: 'batch-1',
  batchCode: 'LOT-2026-12-01',
  quantity: 12,
  expiryDate: new Date('2026-12-01T12:00:00Z'),
  receivedAt: new Date('2026-11-01T12:00:00Z'),
  holdStatus: null,
  expiryStatus: 'OK',
  product: { name: 'Coca Cola de 2.5 Litros' },
  variant: { sku: 'SKU-COCA-25' },
  branch: { name: 'Sucursal Principal' },
} as unknown as ProductBatchRow;

function renderTable() {
  return render(<BatchTable batches={[batch]} storeId="store-1" subdomain="shop" isOwnerOrAdmin />);
}

describe('BatchTable', () => {
  it('shows the column header and a row with the data of the batch on a computer', () => {
    window.innerWidth = 1400;
    renderTable();

    expect(screen.getByText('Cantidad')).toBeDefined();
    expect(screen.getByText('Vencimiento')).toBeDefined();
    expect(screen.getByText('LOT-2026-12-01')).toBeDefined();
    expect(screen.getByText(/Coca Cola de 2.5 Litros/)).toBeDefined();
    expect(screen.getByText('Sucursal Principal')).toBeDefined();
    expect(screen.getByText('Vigente')).toBeDefined();
  });

  it('has no table element: the rows are the shared industrial rows', () => {
    window.innerWidth = 1400;
    renderTable();

    expect(screen.queryByRole('table')).toBeNull();
  });

  it('puts the data of the batch under its code on a phone', () => {
    window.innerWidth = 500;
    renderTable();

    expect(screen.getByText('LOT-2026-12-01')).toBeDefined();
    expect(screen.getByText(/Coca Cola de 2.5 Litros/)).toBeDefined();
    expect(screen.getByText(/Sucursal Principal/)).toBeDefined();
    expect(screen.getByText('Vigente')).toBeDefined();
  });

  it('keeps the actions of the batch on the row', () => {
    window.innerWidth = 500;
    renderTable();

    expect(screen.getByRole('button', { name: 'Acciones del lote' })).toBeDefined();
  });
});
