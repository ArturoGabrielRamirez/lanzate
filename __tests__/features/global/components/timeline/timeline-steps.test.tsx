/**
 * TimelineSteps Tests
 *
 * The steps of an expanded timeline are StatTiles in a row: the summary plus one tile per step,
 * with a connector between steps that is dashed next to a step that has not happened yet.
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';
import { TimelineSteps } from '@/features/global/components/timeline';

afterEach(() => {
  cleanup();
});

describe('TimelineSteps', () => {
  it('shows the summary and every step', () => {
    render(
      <TimelineSteps
        summary={{ value: 'Open', description: 'Pending' }}
        steps={[
          { id: 'a', value: 'Created', description: '26 nov' },
          { id: 'b', value: 'Paid', description: 'Pending', future: true, dimmed: true },
        ]}
      />,
    );
    expect(screen.getByText('Open')).toBeTruthy();
    expect(screen.getByText('Created')).toBeTruthy();
    expect(screen.getByText('Paid')).toBeTruthy();
  });

  it('draws a solid connector between past steps and a dashed one next to a future step', () => {
    const { container } = render(
      <TimelineSteps
        summary={{ value: 'S' }}
        steps={[
          { id: 'a', value: 'A' },
          { id: 'b', value: 'B' },
          { id: 'c', value: 'C', future: true },
        ]}
      />,
    );
    const connectors = container.querySelectorAll('span[aria-hidden="true"].h-px');
    expect(connectors.length).toBe(2);
    expect(connectors[0]!.className).toContain('bg-border/60');
    expect(connectors[1]!.className).toContain('border-dashed');
  });
});
