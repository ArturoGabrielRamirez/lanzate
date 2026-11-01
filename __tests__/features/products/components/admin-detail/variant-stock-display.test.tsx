/**
 * VariantStockDisplay Tests
 *
 * The stock of a variant as the variants table shows it, on the desktop cell and on the phone row.
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';
import { VariantStockDisplay } from '@/features/products/components/admin-detail/variant-stock-display';

afterEach(() => {
  cleanup();
});

const inventory = [{ branchId: 'b1', branchName: 'Principal', quantity: 40, lowStockThreshold: 10 }];

describe('VariantStockDisplay', () => {
  it('says Ilimitado for a variant that does not count its stock', () => {
    render(<VariantStockDisplay variant={{ isStockTracked: false, totalStock: 0, inventory: [] }} />);

    expect(screen.getByText('Ilimitado')).toBeDefined();
  });

  it('shows a badge when the variant is out of stock', () => {
    render(<VariantStockDisplay variant={{ isStockTracked: true, totalStock: 0, inventory: [] }} />);

    expect(screen.getByText('Sin Stock')).toBeDefined();
  });

  it('shows a badge with the units when the stock is low', () => {
    render(<VariantStockDisplay variant={{ isStockTracked: true, totalStock: 5, inventory }} />);

    expect(screen.getByText(/Stock Bajo/)).toBeDefined();
    expect(screen.getByText(/\(5\)/)).toBeDefined();
  });

  it('shows the units when there is enough stock', () => {
    render(<VariantStockDisplay variant={{ isStockTracked: true, totalStock: 40, inventory }} />);

    expect(screen.getByText('40 uds.')).toBeDefined();
  });
});
