/**
 * Item hoverCorners / iconRounded="none" Tests
 *
 * `hoverCorners` draws four primary corner marks that appear when the item is hovered or its
 * wrapping link is keyboard-focused. `iconRounded="none"` gives a square icon box.
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';
import { Item } from '@/features/global/components/item/item';

afterEach(() => {
  cleanup();
});

function corners(container: HTMLElement) {
  return container.querySelectorAll('[data-slot="item-corner"]');
}

describe('Item hoverCorners', () => {
  it('renders no corner marks by default', () => {
    const { container } = render(<Item label="L" />);
    expect(corners(container).length).toBe(0);
  });

  it('renders four decorative primary corners when enabled', () => {
    const { container } = render(<Item label="L" hoverCorners />);
    const marks = corners(container);
    expect(marks.length).toBe(4);
    marks.forEach((m) => {
      expect(m.getAttribute('aria-hidden')).toBe('true');
      expect(m.className).toContain('border-primary');
      expect(m.className).toContain('pointer-events-none');
      expect(m.className).toContain('opacity-0');
      expect(m.className).toContain('group-hover:opacity-100');
    });
  });

  it('keeps the corners when the item is animated', () => {
    const { container } = render(<Item label="L" hoverCorners animate />);
    expect(corners(container).length).toBe(4);
  });
});

describe('Item iconRounded none', () => {
  it('gives a square icon box', () => {
    render(<Item label="L" icon={<span data-testid="ic" />} iconRounded="none" />);
    expect(screen.getByTestId('ic').parentElement!.className).toContain('rounded-none');
  });
});
