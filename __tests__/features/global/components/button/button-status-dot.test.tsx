/**
 * Button: statusDot
 *
 * An icon button that also says how something is (the connection in the POS bar) carries a small
 * dot on its corner: one per state, hidden from screen readers (the button's name says the state
 * in words), and nothing at all without the prop.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, render, screen } from '@/__tests__/helpers/render-with-intl';
import { Button } from '@/features/global/components/button/button';

afterEach(() => {
  cleanup();
});

const dotOf = () => screen.getByRole('button').querySelector('[data-status-dot]');

describe('Button statusDot', () => {
  it.each(['success', 'warning', 'muted'] as const)('%s draws one dot, hidden from screen readers', (state) => {
    render(<Button aria-label="Estado: en línea" statusDot={state}>x</Button>);

    expect(dotOf()?.getAttribute('data-status-dot')).toBe(state);
    expect(dotOf()?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByRole('button').className).toContain('relative');
  });

  it('without the prop there is no dot', () => {
    render(<Button>x</Button>);

    expect(dotOf()).toBeNull();
  });
});
