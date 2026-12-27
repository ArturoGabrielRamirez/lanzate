/**
 * LikesDialog
 *
 * Opens with the first page of both sections and their totals; "Load more" adds the next page of the section
 * being looked at, skipping repeats; the button goes away on the last page. The action is mocked.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

type Page<T> = { entries: T[]; hasMore: boolean; total: number };
type Items = { variants: Page<unknown>; stores: Page<unknown> };

const variant = (id: string) => ({
  id,
  createdAt: '2026-12-03T10:00:00.000Z',
  productName: `Producto ${id}`,
  variantLabel: null,
  imageUrl: null,
  storeName: 'Kiosco',
  href: null,
});
const store = (id: string) => ({ id, createdAt: '2026-12-03T10:00:00.000Z', storeName: `Tienda ${id}`, logoUrl: null, href: null });

const first: Items = {
  variants: { entries: [variant('a'), variant('b')], hasMore: true, total: 3 },
  stores: { entries: [store('s1')], hasMore: false, total: 1 },
};
let second: Items;

const action = mock(async (_userId: string, options: { kind: string; page: number }) => ({
  hasError: false,
  message: 'ok',
  payload: options.page === 1 ? first : second,
}));

mock.module('@/features/user-profile/actions/get-public-liked-items.action', () => ({ getPublicLikedItemsAction: action }));

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import { LikesDialog } from '@/features/user-profile/components/likes-dialog';
import messages from '@/messages/es.json';

// Radix tabs and dialogs ask for requestAnimationFrame / cancelAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle));

const L = messages.userProfile.likesDialog;

beforeEach(() => {
  action.mockClear();
  second = {
    // "b" shifted onto page 2 because of a like given meanwhile: it must not show twice
    variants: { entries: [variant('b'), variant('c')], hasMore: false, total: 3 },
    stores: { entries: [], hasMore: false, total: 1 },
  };
});
afterEach(cleanup);

const renderDialog = (initialSection: 'variants' | 'stores' = 'variants') =>
  render(<LikesDialog userId="u1" open onOpenChange={() => {}} initialSection={initialSection} />);

describe('LikesDialog', () => {
  it('reads the first page of both sections when it opens, and shows each total', async () => {
    renderDialog();

    expect(await screen.findByText('Producto a')).toBeTruthy();
    expect(action).toHaveBeenCalledTimes(1);
    expect(action.mock.calls[0][1]).toMatchObject({ kind: 'all', page: 1 });
    expect(screen.getByRole('tab', { name: /Productos.*3/ })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Tiendas.*1/ })).toBeTruthy();
  });

  it('opens on the stores tab when asked to', async () => {
    renderDialog('stores');

    expect(await screen.findByText('Tienda s1')).toBeTruthy();
  });

  it('loads the next page of the section on "Load more", without repeating a row, and hides the button on the last page', async () => {
    renderDialog();
    await screen.findByText('Producto a');

    fireEvent.click(screen.getByRole('button', { name: L.loadMore }));

    expect(await screen.findByText('Producto c')).toBeTruthy();
    expect(action.mock.calls[1][1]).toMatchObject({ kind: 'variants', page: 2 });
    expect(screen.getAllByText('Producto b').length).toBe(1);
    await waitFor(() => expect(screen.queryByRole('button', { name: L.loadMore })).toBeNull());
  });

  it('shows an empty message for a section with nothing', async () => {
    first.stores = { entries: [], hasMore: false, total: 0 };
    renderDialog('stores');

    expect(await screen.findByText(L.emptyStores)).toBeTruthy();
  });
});
