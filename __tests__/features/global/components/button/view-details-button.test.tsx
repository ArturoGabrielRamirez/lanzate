/**
 * ViewDetailsButton Tests
 *
 * The shared button every list uses to open one record: an icon-only control that is still
 * reachable by name, and that lets rows stop the click from reaching the row itself.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, fireEvent, cleanup } from '@/__tests__/helpers/render-with-intl';
import { ViewDetailsButton } from '@/features/global/components/button/view-details-button';

afterEach(() => {
  cleanup();
});

describe('ViewDetailsButton', () => {
  it('points to the record and is named "Ver detalle" by default', () => {
    const { container } = render(<ViewDetailsButton href="/stores/shop/products/p1" />);

    expect(screen.getByLabelText('Ver detalle')).toBeDefined();
    expect(container.querySelector('a')?.getAttribute('href')).toContain('/stores/shop/products/p1');
  });

  it('shows an eye, not an arrow', () => {
    const { container } = render(<ViewDetailsButton href="/stores/shop/products/p1" />);

    expect(container.querySelector('svg.lucide-eye')).not.toBeNull();
    expect(container.querySelector('svg.lucide-arrow-up-right')).toBeNull();
  });

  it('uses the label it is given as its accessible name', () => {
    render(<ViewDetailsButton href="/stores/shop/branches/b1" label="Ver sucursal" />);

    expect(screen.getByLabelText('Ver sucursal')).toBeDefined();
    expect(screen.queryByLabelText('Ver detalle')).toBeNull();
  });

  it('hands the click to the caller so a row can stop it, and keeps the row marker', () => {
    const onClick = mock((event: { stopPropagation: () => void }) => event.stopPropagation());
    const onRowClick = mock(() => {});
    const { container } = render(
      <div onClick={onRowClick}>
        <ViewDetailsButton href="/stores/shop/products/p1" onClick={onClick} data-row-interactive="true" />
      </div>,
    );

    expect(screen.getByLabelText('Ver detalle').getAttribute('data-row-interactive')).toBe('true');
    fireEvent.click(container.querySelector('a')!);

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onRowClick).not.toHaveBeenCalled();
  });
});
