/**
 * DetailList Tests
 *
 * The record list of a detail card: title and optional parts, with a struck figure for voided rows.
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';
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
