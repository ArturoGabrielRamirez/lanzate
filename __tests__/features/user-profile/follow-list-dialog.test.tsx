/**
 * FollowListDialog
 *
 * Opens with the first page, shows the total, and "Load more" adds the next page without repeating a row;
 * the button goes away on the last page. The same dialog serves followers and following (each its own
 * action and texts), and an anonymized account shows as "Deleted account". The actions are mocked.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

type Person = { id: string; username: string; displayName: string | null; avatarUrl: string | null; isAnonymized: boolean };
type Page = { entries: Person[]; hasMore: boolean; total: number };

const person = (id: string, overrides: Partial<Person> = {}): Person => ({
  id,
  username: `user_${id}`,
  displayName: `Persona ${id}`,
  avatarUrl: null,
  isAnonymized: false,
  ...overrides,
});

let first: Page;
let second: Page;
const reply = (page: number) => ({ hasError: false, message: 'ok', payload: page === 1 ? first : second });
const followers = mock(async (_userId: string, options: { page?: number }) => reply(options.page ?? 1));
const following = mock(async (_userId: string, options: { page?: number }) => reply(options.page ?? 1));

mock.module('@/features/user-profile/actions/get-followers.action', () => ({ getFollowersAction: followers }));
mock.module('@/features/user-profile/actions/get-following.action', () => ({ getFollowingAction: following }));

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import { FollowListDialog } from '@/features/user-profile/components/follow-list-dialog';
import messages from '@/messages/es.json';

// Radix dialogs ask for requestAnimationFrame / cancelAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle));

const F = messages.userProfile.followersDrawer;
const G = messages.userProfile.followingDrawer;

beforeEach(() => {
  followers.mockClear();
  following.mockClear();
  first = { entries: [person('a'), person('b')], hasMore: true, total: 3 };
  // "b" shifted onto page 2 because of a follow made meanwhile: it must not show twice
  second = { entries: [person('b'), person('c')], hasMore: false, total: 3 };
});
afterEach(cleanup);

const renderDialog = (direction: 'followers' | 'following' = 'followers') =>
  render(<FollowListDialog direction={direction} userId="u1" username="ana" open onOpenChange={() => {}} />);

describe('FollowListDialog', () => {
  it('reads the first page of followers when it opens and shows the total', async () => {
    renderDialog();

    expect(await screen.findByText('Persona a')).toBeTruthy();
    expect(followers).toHaveBeenCalledTimes(1);
    expect(following).not.toHaveBeenCalled();
    expect(screen.getByText('3 seguidores')).toBeTruthy();
  });

  it('uses the following action and texts for the following list', async () => {
    renderDialog('following');

    expect(await screen.findByText('Persona a')).toBeTruthy();
    expect(following).toHaveBeenCalledTimes(1);
    expect(followers).not.toHaveBeenCalled();
    expect(screen.getByText(G.title)).toBeTruthy();
  });

  it('loads the next page on "Load more", without repeating a row, and hides the button on the last page', async () => {
    renderDialog();
    await screen.findByText('Persona a');

    fireEvent.click(screen.getByRole('button', { name: F.loadMore }));

    expect(await screen.findByText('Persona c')).toBeTruthy();
    expect(followers.mock.calls[1][1]).toMatchObject({ page: 2 });
    expect(screen.getAllByText('Persona b').length).toBe(1);
    await waitFor(() => expect(screen.queryByRole('button', { name: F.loadMore })).toBeNull());
  });

  it('shows an anonymized account as "Deleted account", without its name', async () => {
    first = { entries: [person('a', { isAnonymized: true, username: 'deleted_x', displayName: null })], hasMore: false, total: 1 };
    renderDialog();

    expect(await screen.findByText(F.deletedAccount)).toBeTruthy();
    expect(screen.queryByText('@deleted_x')).toBeNull();
  });

  it('shows an empty message when there is nobody', async () => {
    first = { entries: [], hasMore: false, total: 0 };
    renderDialog();

    expect(await screen.findByText(F.empty)).toBeTruthy();
  });
});
