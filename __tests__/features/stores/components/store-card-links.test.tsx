/**
 * StoreCard / StoresGrid - owners go straight to /operations (offline stage 2a, manual fix 1)
 *
 * The store root (/stores/<sub>) only redirects, and the service worker does not cache redirects,
 * so an owner's card overlay link and the 1-5 shortcut point at /operations. An employee keeps the root.
 * The shortcut hook is replaced by a capture of its `onSelectStore`; the router is a spy.
 */
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';

import { cleanup, render } from '@/__tests__/helpers/render-with-intl';
import type { UserStoreItem } from '@/features/employees/types/employee.types';
import { StoreCard } from '@/features/stores/components/store-card';
import type { SerializedStore } from '@/features/stores/types/store';


let onSelectStore: ((index: number) => void) | undefined;
mock.module('@/features/global/hooks/use-keyboard-shortcuts', () => ({
  useKeyboardShortcuts: (config: { onSelectStore?: (index: number) => void }) => {
    onSelectStore = config.onSelectStore;
  },
}));

const originalWidth = window.innerWidth;
const SUB = 'kiosco';

function makeStore(subdomain = SUB) {
  return {
    id: `id-${subdomain}`,
    name: `Tienda ${subdomain}`,
    subdomain,
    description: null,
    logoUrl: null,
    coverImage: null,
    isEnabled: true,
    createdAt: new Date('2026-01-01T00:00:00Z'),
  } as unknown as SerializedStore;
}

/** The overlay link is the one labelled with the store name. */
function overlayHref(container: HTMLElement) {
  return container.querySelector(`a[aria-label="Tienda ${SUB}"]`)?.getAttribute('href');
}

beforeEach(() => {
  onSelectStore = undefined;
});
afterEach(() => {
  cleanup();
  window.innerWidth = originalWidth;
});

const WIDTHS = [
  { name: 'with menu (mobile)', width: 600 },
  { name: 'without menu (desktop)', width: 1400 },
];

for (const { name, width } of WIDTHS) {
  describe(`StoreCard overlay link, ${name}`, () => {
    it.each([['OWNER' as const], [undefined]])('role %p goes to /operations', (role) => {
      window.innerWidth = width;
      const { container } = render(<StoreCard store={makeStore()} index={0} role={role} />);
      expect(overlayHref(container)).toMatch(new RegExp(`/stores/${SUB}/operations$`));
    });

    it('EMPLOYEE goes to the store root', () => {
      window.innerWidth = width;
      const { container } = render(<StoreCard store={makeStore()} index={0} role="EMPLOYEE" />);
      expect(overlayHref(container)).toMatch(new RegExp(`/stores/${SUB}$`));
    });
  });
}

describe('StoresGrid keyboard shortcut 1-5', () => {
  async function mountGrid(stores: UserStoreItem[]) {
    const { StoresGrid } = await import('@/features/stores/components/stores-grid');
    const push = mock((href: string) => {
      void href;
    });
    const router = { back() {}, forward() {}, refresh() {}, replace() {}, prefetch() {}, push, bfcacheId: '' };
    render(
      <AppRouterContext.Provider value={router as never}>
        <StoresGrid stores={stores} accountType="FREE" totalCount={stores.length} showNewStoreCard={false} />
      </AppRouterContext.Provider>,
    );
    return push;
  }

  const item = (subdomain: string, role: 'OWNER' | 'EMPLOYEE') =>
    ({ ...makeStore(subdomain), role }) as unknown as UserStoreItem;

  it('owner: pushes /operations', async () => {
    const push = await mountGrid([item('uno', 'OWNER'), item('dos', 'EMPLOYEE')]);
    onSelectStore?.(1);
    expect(push.mock.calls.map((c) => c[0])).toEqual([expect.stringMatching(/\/stores\/uno\/operations$/)]);
  });

  it('employee: pushes the store root', async () => {
    const push = await mountGrid([item('uno', 'OWNER'), item('dos', 'EMPLOYEE')]);
    onSelectStore?.(2);
    expect(push.mock.calls.map((c) => c[0])).toEqual([expect.stringMatching(/\/stores\/dos$/)]);
  });

  it('an index without a store pushes nothing', async () => {
    const push = await mountGrid([item('uno', 'OWNER')]);
    onSelectStore?.(4);
    expect(push.mock.calls.length).toBe(0);
  });
});
