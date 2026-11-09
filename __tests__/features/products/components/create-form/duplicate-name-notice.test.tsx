/**
 * DuplicateNameNotice Tests
 *
 * The soft hint under the product name: it points to the product that already has the name (a link
 * to its detail, in a new tab so the form is not lost) and never blocks anything.
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';
import { DuplicateNameNotice } from '@/features/products/components/create-form/duplicate-name-notice';

afterEach(cleanup);

describe('DuplicateNameNotice', () => {
  it('names the existing product and links to its detail in a new tab', () => {
    render(<DuplicateNameNotice count={1} match={{ id: 'p9', name: 'Yerba 1kg' }} subdomain="shop" />);

    expect(screen.getByText(/Ya tenés un producto con este nombre/)).toBeDefined();
    const link = screen.getByRole('link', { name: /Yerba 1kg/ });
    expect(link.getAttribute('href')).toContain('/stores/shop/products/p9');
    expect(link.getAttribute('target')).toBe('_blank');
  });

  it('says how many there are when there is more than one', () => {
    render(<DuplicateNameNotice count={3} match={{ id: 'p9', name: 'Yerba 1kg' }} subdomain="shop" />);

    expect(screen.getByText(/Ya tenés 3 productos con este nombre/)).toBeDefined();
  });

  it('reminds about variants and does not block: it is a status, not an error', () => {
    render(<DuplicateNameNotice count={1} match={{ id: 'p9', name: 'Yerba 1kg' }} subdomain="shop" />);

    expect(screen.getByRole('status').textContent).toContain('usá variantes');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
