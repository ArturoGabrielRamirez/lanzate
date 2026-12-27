/**
 * StatTile Tests
 *
 * One tile for page figures and timeline steps: the optional parts (icon box, description,
 * centering, faded state) only show when asked for.
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';
import { StatTile } from '@/features/global/components/stat-tile/stat-tile';

afterEach(() => {
  cleanup();
});

function tileOf(text: string) {
  return screen.getByText(text).closest('div.border')!;
}

describe('StatTile', () => {
  it('renders label and value as a flat bordered tile', () => {
    render(<StatTile label="Stock" value={28} />);
    expect(screen.getByText('Stock')).toBeTruthy();
    expect(screen.getByText('28')).toBeTruthy();
    expect(tileOf('28').className).toContain('border-border');
  });

  it('tints the border when highlighted', () => {
    render(<StatTile label="L" value="V" highlight />);
    expect(tileOf('V').className).toContain('border-primary/40');
  });

  it('centers, fades and shows description and a tinted icon box when asked', () => {
    render(
      <StatTile
        icon={<svg data-testid="ic" />}
        iconVariant="success"
        value="Order created"
        mono={false}
        description="26 nov"
        align="center"
        dimmed
      />,
    );
    const tile = tileOf('Order created');
    expect(tile.className).toContain('items-center');
    expect(tile.className).toContain('opacity-50');
    expect(screen.getByText('26 nov')).toBeTruthy();
    expect(screen.getByTestId('ic').parentElement!.className).toContain('rounded-[4px]');
  });

  it('puts a bare icon next to the label when there is no iconVariant', () => {
    render(<StatTile icon={<svg data-testid="ic" />} label="L" value="V" />);
    expect(screen.getByTestId('ic').parentElement!.textContent).toContain('L');
  });
});
