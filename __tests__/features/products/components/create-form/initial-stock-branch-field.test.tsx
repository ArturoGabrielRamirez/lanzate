/**
 * InitialStockBranchField Tests
 *
 * Which branch receives the opening stock of a new product. It opens on the main branch (where the
 * stock went before, without saying so) and tells where the stock lands.
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';
import { InitialStockBranchField } from '@/features/products/components/create-form/initial-stock-branch-field';

afterEach(cleanup);

const branches = [
  { id: 'norte', name: 'Norte' },
  { id: 'centro', name: 'Centro', isMain: true },
];

describe('InitialStockBranchField', () => {
  it('opens on the main branch when nothing was chosen, and says it is the main one', () => {
    render(<InitialStockBranchField branches={branches} value={null} onChange={() => {}} />);

    expect(screen.getByRole('combobox').textContent).toContain('Centro (principal)');
  });

  it('shows the chosen branch', () => {
    render(<InitialStockBranchField branches={branches} value="norte" onChange={() => {}} />);

    expect(screen.getByRole('combobox').textContent).toContain('Norte');
  });

  it('tells where the stock goes', () => {
    render(<InitialStockBranchField branches={branches} value={null} onChange={() => {}} />);

    expect(screen.getByText('Sucursal del stock inicial')).toBeDefined();
    expect(screen.getByText(/El stock que cargues ahora entra en esta sucursal/)).toBeDefined();
  });
});
