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
  it('shows only the first products, with a button to see all of them', () => {
    render(<AnalyticsTopProducts products={makeProducts(10)} />);

    expect(screen.queryAllByText(/^\d+\. Producto/).length).toBe(ANALYTICS_TOP_PRODUCTS_VISIBLE);
    expect(screen.getByRole('button', { name: /Ver todos \(10\)/ })).toBeTruthy();
  });

  it('shows all of them when the button is pressed and goes back with "Ver menos"', () => {
    render(<AnalyticsTopProducts products={makeProducts(10)} />);

    fireEvent.click(screen.getByRole('button', { name: /Ver todos/ }));
    expect(screen.queryAllByText(/^\d+\. Producto/).length).toBe(10);

    fireEvent.click(screen.getByRole('button', { name: 'Ver menos' }));
    expect(screen.queryAllByText(/^\d+\. Producto/).length).toBe(ANALYTICS_TOP_PRODUCTS_VISIBLE);
  });

  it('has no button when everything fits', () => {
    render(<AnalyticsTopProducts products={makeProducts(ANALYTICS_TOP_PRODUCTS_VISIBLE)} />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});
