/**
 * DetailList Tests
 *
 * The record list of a detail card: title and optional parts, with a struck figure for voided rows.
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, screen, cleanup, fireEvent } from '@/__tests__/helpers/render-with-intl';
import { DetailList, DetailListItem } from '@/features/global/components/detail-list';

afterEach(() => {
  cleanup();
});

describe('DetailList', () => {
  it('renders each item with its optional parts', () => {
    render(
      <DetailList>
        <DetailListItem title="Order #1" description="26 nov" value="$ 10" badge={<b>Void</b>} action={<button type="button">Ver</button>} />
        <DetailListItem title="Order #2" />
      </DetailList>,
    );
    expect(screen.getAllByRole('listitem').length).toBe(2);
    expect(screen.getByText('26 nov')).toBeTruthy();
    expect(screen.getByText('Void')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ver' })).toBeTruthy();
  });

  it('strikes the figure of a voided row', () => {
    render(
      <DetailList>
        <DetailListItem title="Order #1" value="$ 10" struck />
      </DetailList>,
    );
    expect(screen.getByText('$ 10').className).toContain('line-through');
  });

  it('a struck figure is muted by default and red with struckVariant="destructive"', () => {
    render(
      <DetailList>
        <DetailListItem title="A" value="$ 10" struck />
        <DetailListItem title="B" value="$ 20" struck struckVariant="destructive" />
      </DetailList>,
    );
    expect(screen.getByText('$ 10').className).toContain('text-muted-foreground');
    expect(screen.getByText('$ 20').className).toContain('line-through');
    expect(screen.getByText('$ 20').className).toContain('text-destructive');
    expect(screen.getByText('$ 20').className).not.toContain('text-muted-foreground');
  });

  it('shows the tooltip of the figure on hover', async () => {
    render(
      <DetailList>
        <DetailListItem title="A" value="$ 10" struck valueTooltip="Cancelado" />
      </DetailList>,
    );
    fireEvent.pointerMove(screen.getByText('$ 10'), { pointerType: 'mouse' });
    expect((await screen.findAllByText('Cancelado')).length).toBeGreaterThan(0);
  });

  it('shows the icon, the notes under the figure and the full-width content under the row', () => {
    render(
      <DetailList>
        <DetailListItem
          icon={<svg data-testid="ic" />}
          title="Cash"
          value="$ 10"
          valueNote={<span>Change $ 2</span>}
        >
          <button type="button">Void</button>
        </DetailListItem>
      </DetailList>,
    );
    expect(screen.getByTestId('ic')).toBeTruthy();
    expect(screen.getByText('Change $ 2')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Void' })).toBeTruthy();
  });

  it('renders the list and the item as the given elements', () => {
    const { container } = render(
      <DetailList as="ol">
        <DetailListItem as="div" title="A" />
      </DetailList>,
    );
    expect(container.querySelector('ol')).toBeTruthy();
    expect(container.querySelector('li')).toBeNull();
  });
});
