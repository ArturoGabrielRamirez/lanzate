/**
 * Analytics cards Tests
 *
 * The top products card shows the first few products and a button for the rest.
 */

import { describe, it, expect } from 'bun:test';

import { fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl';
import { AnalyticsTopProducts } from '@/features/analytics/components/analytics-top-products';
import { ANALYTICS_TOP_PRODUCTS_VISIBLE } from '@/features/analytics/constants/analytics-top-products.constants';
import type { AnalyticsTopProduct } from '@/features/analytics/types';

const makeProducts = (count: number): AnalyticsTopProduct[] =>
  Array.from({ length: count }, (_, index) => ({
    productId: `p${index}`,
    productName: `Producto ${index + 1}`,
    imageUrl: null,
    totalUnits: 10 - index,
    totalRevenue: 1000 - index * 10,
  }));

describe('AnalyticsTopProducts', () => {
  it('shows only the first products, with a "Ver más" button', () => {
    render(<AnalyticsTopProducts products={makeProducts(10)} />);

    expect(screen.queryAllByText(/^\d+\. Producto/).length).toBe(ANALYTICS_TOP_PRODUCTS_VISIBLE);
    expect(screen.getByRole('button', { name: 'Ver más' })).toBeTruthy();
  });

  it('opens the whole ranking in a panel and closes it with "Ver menos"', () => {
    render(<AnalyticsTopProducts products={makeProducts(10)} />);
    expect(screen.queryByText('10. Producto 10')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Ver más' }));
    expect(screen.getByText('10. Producto 10')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Ver menos' }));
    expect(screen.queryByText('10. Producto 10')).toBeNull();
  });

  it('closes the panel with Escape and when clicking outside of it', () => {
    render(<AnalyticsTopProducts products={makeProducts(10)} />);

    fireEvent.click(screen.getByRole('button', { name: 'Ver más' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByText('10. Producto 10')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Ver más' }));
    fireEvent.pointerDown(document.body);
    expect(screen.queryByText('10. Producto 10')).toBeNull();
  });

  it('has no button when everything fits', () => {
    render(<AnalyticsTopProducts products={makeProducts(ANALYTICS_TOP_PRODUCTS_VISIBLE)} />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});
