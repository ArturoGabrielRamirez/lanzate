/**
 * StatTile — tone
 *
 * `tone` colors the border and the figure of the tile (primary, warning, destructive); `highlight`
 * stays as the primary tint; `dimmed` fades the tile.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, render } from '@/__tests__/helpers/render-with-intl';
import { StatTile } from '@/features/global/components/stat-tile/stat-tile';

afterEach(cleanup);

const tileOf = (ui: React.ReactElement) => {
  const { container } = render(ui);
  return container.firstElementChild as HTMLElement;
};

describe('StatTile tone', () => {
  it('has the plain border without a tone', () => {
    expect(tileOf(<StatTile label="Stock" value={3} />).className).toContain('border-border');
  });

  it.each([
    ['primary', 'border-primary/40', 'text-primary'],
    ['warning', 'border-amber-500/40', 'text-amber-600'],
    ['destructive', 'border-destructive/40', 'text-destructive'],
  ] as const)('%s tints the border and the figure', (tone, border, text) => {
    const tile = tileOf(<StatTile label="Stock" value={3} tone={tone} />);
    expect(tile.className).toContain(border);
    expect(tile.className).not.toContain('border-border');
    expect(tile.innerHTML).toContain(text);
  });

  it('highlight keeps tinting the border as the primary tone', () => {
    expect(tileOf(<StatTile label="Stock" value={3} highlight />).className).toContain('border-primary/40');
  });

  it('dimmed fades the tile', () => {
    expect(tileOf(<StatTile label="Stock" value={0} dimmed />).className).toContain('opacity-50');
  });
});
