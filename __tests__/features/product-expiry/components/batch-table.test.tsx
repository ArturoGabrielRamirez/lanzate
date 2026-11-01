/**
 * BatchTable Tests
 *
 * The batches have nine columns, which do not fit on a phone: there they are shown as cards with
 * the same data; on a computer they stay a table.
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
  it('is a table on a computer', () => {
    window.innerWidth = 1400;
    renderTable();

    expect(screen.getByRole('table')).toBeDefined();
    expect(screen.getByText('Coca Cola de 2.5 Litros')).toBeDefined();
  });

  it('is a list of cards on a phone, with all the data of the batch', () => {
    window.innerWidth = 500;
    renderTable();

    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText('Coca Cola de 2.5 Litros')).toBeDefined();
    expect(screen.getByText('SKU-COCA-25')).toBeDefined();
    expect(screen.getByText('Sucursal Principal')).toBeDefined();
    expect(screen.getByText('LOT-2026-12-01')).toBeDefined();
    expect(screen.getByText('12')).toBeDefined();
    expect(screen.getByText('Vigente')).toBeDefined();
    expect(screen.getByText('Cantidad')).toBeDefined();
    expect(screen.getByText('Vencimiento')).toBeDefined();
  });

  it('keeps the actions of the batch on the card', () => {
    window.innerWidth = 500;
    renderTable();

    expect(screen.getByRole('button', { name: 'Acciones del lote' })).toBeDefined();
  });
});
