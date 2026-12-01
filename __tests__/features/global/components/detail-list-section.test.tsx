/**
 * DetailListSection Tests
 *
 * The frame of the lists under a detail page: heading with count and action, then either the
 * industrial table (header + rows) or the empty state.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, render, screen } from '@/__tests__/helpers/render-with-intl';
import { DetailListSection } from '@/features/global/components/detail-list-section';

afterEach(cleanup);

describe('DetailListSection', () => {
  it('shows the title, the count, the action, the header and the rows', () => {
    render(
      <DetailListSection
        icon={<svg />}
        title="Variantes"
        count={2}
        action={<button type="button">Agregar</button>}
        header={<div>Cabecera</div>}
      >
        <div>Fila 1</div>
        <div>Fila 2</div>
      </DetailListSection>,
    );

    expect(screen.getByText('Variantes')).toBeDefined();
    expect(screen.getByText('2')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Agregar' })).toBeDefined();
    expect(screen.getByText('Cabecera')).toBeDefined();
    expect(screen.getByText('Fila 1')).toBeDefined();
    expect(screen.getByText('Fila 2')).toBeDefined();
  });

  it('shows the empty state instead of the table when it is empty', () => {
    render(
      <DetailListSection
        icon={<svg />}
        title="Variantes"
        header={<div>Cabecera</div>}
        isEmpty
        emptyState={<div>Sin variantes</div>}
      />,
    );

    expect(screen.getByText('Sin variantes')).toBeDefined();
    expect(screen.queryByText('Cabecera')).toBeNull();
  });
});
