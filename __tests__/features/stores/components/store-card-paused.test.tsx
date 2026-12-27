/**
 * StoreCard - "Paused" badge (settings reorganization, stage 2)
 *
 * A store with `isEnabled: false` shows "Pausada" in the full card (desktop) and a single "P" in the
 * compact card (mobile, width < 1024). A store with `isEnabled: true` shows neither.
 */
import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, render } from '@/__tests__/helpers/render-with-intl';
import { StoreCard } from '@/features/stores/components/store-card';
import type { SerializedStore } from '@/features/stores/types/store';

const originalWidth = window.innerWidth;

afterEach(() => {
  cleanup();
  window.innerWidth = originalWidth;
});

function makeStore(isEnabled: boolean) {
  return {
    id: 'store-1',
    name: 'Kiosco',
    subdomain: 'kiosco',
    description: null,
    logoUrl: null,
    coverImage: null,
    isEnabled,
    createdAt: new Date('2026-01-01T00:00:00Z'),
  } as unknown as SerializedStore;
}

describe('StoreCard - paused badge, full card (desktop)', () => {
  it('shows "pausada" when isEnabled is false', () => {
    window.innerWidth = 1400;
    const { container } = render(<StoreCard store={makeStore(false)} index={0} role="OWNER" />);

    expect(container.textContent?.toLowerCase()).toContain('pausada');
    expect(container.textContent?.toLowerCase()).not.toContain('deshabilitada');
  });

  it('shows no paused badge when isEnabled is true', () => {
    window.innerWidth = 1400;
    const { container } = render(<StoreCard store={makeStore(true)} index={0} role="OWNER" />);

    expect(container.textContent?.toLowerCase()).not.toContain('pausada');
  });
});

describe('StoreCard - paused badge, compact card (mobile)', () => {
  it('shows only the letter "P" when isEnabled is false', async () => {
    window.innerWidth = 600;
    const { container } = render(<StoreCard store={makeStore(false)} index={0} role="OWNER" />);

    // The compact label is the store name followed by the circle badge with one letter.
    await Promise.resolve();
    expect(container.textContent?.toLowerCase()).not.toContain('pausada');
    const circles = Array.from(container.querySelectorAll('*')).filter(
      (el) => el.children.length === 0 && el.textContent === 'P',
    );
    expect(circles.length).toBeGreaterThan(0);
  });

  it('shows no "P" when isEnabled is true', () => {
    window.innerWidth = 600;
    const { container } = render(<StoreCard store={makeStore(true)} index={0} role="OWNER" />);

    const circles = Array.from(container.querySelectorAll('*')).filter(
      (el) => el.children.length === 0 && el.textContent === 'P',
    );
    expect(circles.length).toBe(0);
  });

  it('an employee of a paused store sees both letters, "E" and "P"', () => {
    window.innerWidth = 600;
    const { container } = render(<StoreCard store={makeStore(false)} index={0} role="EMPLOYEE" />);

    const letters = Array.from(container.querySelectorAll('*'))
      .filter((el) => el.children.length === 0)
      .map((el) => el.textContent);
    expect(letters).toContain('E');
    expect(letters).toContain('P');
  });
});
