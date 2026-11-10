/**
 * OrderStockAlert — the stock notes on the order detail.
 *
 * Covers the note a cancel or refund leaves when the line's variant was
 * archived and its units didn't go back to stock
 * (agent-os/audits/sales-bajo-archived-variant-stock.md): it has its own text,
 * not the "faltó stock" one an unknown code used to fall back to.
 */

import { describe, expect, it } from 'bun:test';

import { render, screen } from '@/__tests__/helpers/render-with-intl';
import { OrderStockAlert } from '@/features/sales/components/order-detail/order-stock-alert';


describe('OrderStockAlert', () => {
  it('shows the archived-variant note with its own text', () => {
    render(
      <OrderStockAlert
        warnings={[{ code: 'ARCHIVED_VARIANT_NOT_RESTOCKED', productName: 'Remera (Rojo / M)', quantity: 3 }]}
      />,
    );

    expect(screen.getByText('Remera (Rojo / M): 3 unidades no volvieron al stock porque la variante fue eliminada.')).toBeTruthy();
    expect(screen.queryByText(/faltaron/)).toBeNull();
  });

  it('singular for one unit', () => {
    render(
      <OrderStockAlert warnings={[{ code: 'ARCHIVED_VARIANT_NOT_RESTOCKED', productName: 'Taza', quantity: 1 }]} />,
    );

    expect(screen.getByText('Taza: 1 unidad no volvió al stock porque la variante fue eliminada.')).toBeTruthy();
  });
});
