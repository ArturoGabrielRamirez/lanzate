/**
 * DetailPageLayout
 *
 * `topSection` is a full-width block above the two-column grid.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, render } from '@/__tests__/helpers/render-with-intl';
import { DetailPageLayout } from '@/features/global/components/detail-page-layout';

afterEach(cleanup);

describe('DetailPageLayout', () => {
  it('draws topSection before the columns and the bottom section', () => {
    const { container } = render(
      <DetailPageLayout
        topSection={<p>top</p>}
        leftColumn={<p>left</p>}
        rightColumn={<p>right</p>}
        bottomSection={<p>bottom</p>}
      />,
    );
    const text = container.textContent ?? '';
    expect(text).toBe('topleftrightbottom');
    expect(text.indexOf('top')).toBeLessThan(text.indexOf('left'));
    expect(text.indexOf('left')).toBeLessThan(text.indexOf('right'));
    expect(text.indexOf('right')).toBeLessThan(text.indexOf('bottom'));
  });

  it('keeps the same structure when there is no topSection', () => {
    const { container } = render(
      <DetailPageLayout leftColumn={<p>left</p>} rightColumn={<p>right</p>} />,
    );
    const root = container.firstElementChild as HTMLElement;
    // Only the grid: no extra wrapper in front of it
    expect(root.children.length).toBe(1);
    expect(root.firstElementChild?.textContent).toBe('leftright');
  });
});
