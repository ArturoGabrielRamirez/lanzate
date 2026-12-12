/**
 * Storefront likes (provider + heart)
 *
 * The page is cached, so what the person liked is read in the browser after load. A heart changes at
 * once and goes back if the server refuses; a visitor without session is sent to log in. Outside the
 * provider (the theme editor's preview) no heart is drawn. The actions are mocked.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

type Result = { hasError: boolean; message: string; payload: unknown };

let myLikes: Result;
let variantToggle: Result;
const getMyStoreLikesAction = mock(async () => myLikes);
const toggleVariantLikeAction = mock(async (_variantId: string) => variantToggle);
const toggleStoreLikeAction = mock(async (_storeId: string) => variantToggle);

mock.module('@/features/likes/actions', () =>
  mockBarrelExports('features/likes/actions/index.ts', {
    getMyStoreLikesAction,
    toggleVariantLikeAction,
    toggleStoreLikeAction,
  }),
);

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import { StorefrontLikeButton } from '@/features/storefront/components/storefront-like-button';
import { StorefrontLikesProvider } from '@/features/storefront/context/likes-context';
import esMessages from '@/messages/es.json';

const L = esMessages.storefront.likes;
const ok = (payload: unknown): Result => ({ hasError: false, message: 'ok', payload });

const assign = mock((_url: string) => {});

beforeEach(() => {
  myLikes = ok({ authenticated: true, variantIds: [], storeLiked: false });
  variantToggle = ok({ liked: true, count: 5 });
  getMyStoreLikesAction.mockClear();
  toggleVariantLikeAction.mockClear();
  toggleStoreLikeAction.mockClear();
  assign.mockClear();
  Object.defineProperty(window, 'location', {
    value: { href: 'http://localhost:3000/es/s/shop/products/mate', origin: 'http://localhost:3000', assign },
    writable: true,
    configurable: true,
  });
});
afterEach(cleanup);

const renderHeart = (props: { kind: 'variant' | 'store'; variantId?: string; initialCount?: number }) =>
  render(
    <StorefrontLikesProvider storeId="store-1">
      <StorefrontLikeButton {...props} />
    </StorefrontLikesProvider>,
  );

describe('StorefrontLikeButton', () => {
  it('draws nothing outside the provider', () => {
    render(<StorefrontLikeButton kind="variant" variantId="v1" />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('is disabled until the first read of the likes finishes, then shows the liked state', async () => {
    myLikes = ok({ authenticated: true, variantIds: ['v1'], storeLiked: false });
    renderHeart({ kind: 'variant', variantId: 'v1' });

    expect(screen.getByRole('button').hasAttribute('disabled')).toBe(true);

    const pressed = await screen.findByRole('button', { name: L.unlikeProduct });
    expect(pressed.getAttribute('aria-pressed')).toBe('true');
    expect(pressed.hasAttribute('disabled')).toBe(false);
  });

  it('likes a variant: heart on at once, action called, the total comes from the server', async () => {
    renderHeart({ kind: 'variant', variantId: 'v1', initialCount: 4 });

    fireEvent.click(await screen.findByRole('button', { name: L.likeProduct }));

    await waitFor(() => expect(toggleVariantLikeAction).toHaveBeenCalledWith('v1'));
    const heart = await screen.findByRole('button', { name: L.unlikeProduct });
    expect(heart.textContent).toContain('5');
  });

  it('goes back when the server refuses the like', async () => {
    variantToggle = { hasError: true, message: 'likes.errors.ownStore', payload: null };
    renderHeart({ kind: 'variant', variantId: 'v1' });

    fireEvent.click(await screen.findByRole('button', { name: L.likeProduct }));

    await waitFor(() => expect(toggleVariantLikeAction).toHaveBeenCalled());
    const heart = await screen.findByRole('button', { name: L.likeProduct });
    expect(heart.getAttribute('aria-pressed')).toBe('false');
  });

  it('sends a visitor without session to log in, without calling the action', async () => {
    myLikes = ok({ authenticated: false, variantIds: [], storeLiked: false });
    renderHeart({ kind: 'variant', variantId: 'v1' });

    fireEvent.click(await screen.findByRole('button', { name: L.likeProduct }));

    expect(toggleVariantLikeAction).not.toHaveBeenCalled();
    expect(assign).toHaveBeenCalledTimes(1);
    expect(String(assign.mock.calls[0][0])).toContain('/login');
  });

  it('likes the store with its own action', async () => {
    variantToggle = ok({ liked: true, count: 9 });
    renderHeart({ kind: 'store' });

    fireEvent.click(await screen.findByRole('button', { name: L.likeStore }));

    await waitFor(() => expect(toggleStoreLikeAction).toHaveBeenCalledWith('store-1'));
    expect((await screen.findByRole('button', { name: L.unlikeStore })).getAttribute('aria-pressed')).toBe('true');
  });
});
