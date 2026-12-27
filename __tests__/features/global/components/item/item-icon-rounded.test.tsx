/**
 * Item iconRounded Tests
 *
 * The icon box accepts the global 4px radius ("control") besides "md" and "full".
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';
import { Item } from '@/features/global/components/item/item';

afterEach(() => {
  cleanup();
});

function iconBox(rounded?: 'control' | 'md' | 'full') {
  render(<Item label="L" icon={<span data-testid="ic" />} iconRounded={rounded} />);
  return screen.getByTestId('ic').parentElement!;
}

describe('Item iconRounded', () => {
  it('uses the 4px radius for "control"', () => {
    expect(iconBox('control').className).toContain('rounded-[4px]');
  });
  it('keeps rounded-md by default', () => {
    expect(iconBox().className).toContain('rounded-md');
  });
});
