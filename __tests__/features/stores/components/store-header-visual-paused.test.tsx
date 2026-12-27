/**
 * StoreHeaderVisual - "Paused" badge (settings reorganization, stage 2)
 *
 * The persistent badge shows only to the owner of a paused store (`isOwner && !store.isEnabled`).
 * An employee never sees it, and a normal store has none.
 */
import { afterEach, describe, expect, it, mock } from 'bun:test';

// The toolbar has its own data needs (notifications, links); it is not what this test is about.
mock.module('@/features/stores/components/store-header-toolbar', () => ({
  StoreHeaderToolbar: () => null,
}));

import { cleanup, render } from '@/__tests__/helpers/render-with-intl';
import { StoreHeaderVisual } from '@/features/stores/components/store-header-visual';
import type { SerializedStore } from '@/features/stores/types/store';

afterEach(() => cleanup());

function makeStore(isEnabled: boolean) {
  return {
    id: 'store-1',
    name: 'Kiosco',
    subdomain: 'kiosco',
    description: null,
    logoUrl: null,
    coverImage: null,
    bannerCrop: null,
    logoCrop: null,
    isEnabled,
    createdAt: new Date('2026-01-01T00:00:00Z'),
  } as unknown as SerializedStore;
}

describe('StoreHeaderVisual - paused badge', () => {
  it('owner of a paused store sees "pausada"', () => {
    const { container } = render(<StoreHeaderVisual store={makeStore(false)} isOwner subdomain="kiosco" />);

    expect(container.textContent?.toLowerCase()).toContain('pausada');
    expect(container.textContent?.toLowerCase()).not.toContain('deshabilitada');
  });

  it('an employee of a paused store does not see it', () => {
    const { container } = render(<StoreHeaderVisual store={makeStore(false)} isOwner={false} subdomain="kiosco" />);

    expect(container.textContent?.toLowerCase()).not.toContain('pausada');
  });

  it('owner of a normal store does not see it', () => {
    const { container } = render(<StoreHeaderVisual store={makeStore(true)} isOwner subdomain="kiosco" />);

    expect(container.textContent?.toLowerCase()).not.toContain('pausada');
  });
});
