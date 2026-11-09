/**
 * StoreCard – shortcut hint
 *
 * The keys 1–5 of the stores list open the first five stores of the list, the ones the user owns and
 * the ones they work at alike (StoresGrid picks `stores[n - 1]`). The hint with the number was only
 * drawn on owned stores, so a store of an employee answered to its key without showing it.
 */

import { beforeEach, describe, it, expect } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store';
import { StoreCard } from '@/features/stores/components/store-card';
import type { SerializedStore } from '@/features/stores/types/store';

const store = {
  id: 'store-1',
  name: 'Kiosco',
  subdomain: 'kiosco',
  description: null,
  logoUrl: null,
  coverImage: null,
  isEnabled: true,
  createdAt: new Date('2026-01-01T00:00:00Z'),
} as unknown as SerializedStore;

function hasHint(container: HTMLElement, key: string) {
  return Array.from(container.querySelectorAll('kbd')).some((k) => k.textContent === key);
}

describe('StoreCard – number hint', () => {
  // The number is drawn only in the "inline" hint mode (the other two are the status bar and off).
  beforeEach(() => {
    useKeyboardShortcutsStore.getState().setHintMode('inline');
  });

  it('shows the number on a store the user owns', () => {
    const { container } = render(<StoreCard store={store} index={0} role="OWNER" />);

    expect(hasHint(container, '1')).toBe(true);
  });

  it('shows the number on a store the user works at', () => {
    const { container } = render(<StoreCard store={store} index={1} role="EMPLOYEE" />);

    expect(hasHint(container, '2')).toBe(true);
  });

  it('shows no number past the fifth store, there is no key for it', () => {
    const { container } = render(<StoreCard store={store} index={5} role="OWNER" />);

    expect(hasHint(container, '6')).toBe(false);
  });

  it('writes the employee badge in the language of the user', () => {
    const { container } = render(<StoreCard store={store} index={0} role="EMPLOYEE" />);

    expect(container.textContent).toContain('Empleado');
  });
});
