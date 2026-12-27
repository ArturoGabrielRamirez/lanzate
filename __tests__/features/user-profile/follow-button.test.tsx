/**
 * FollowButton
 *
 * Follow, unfollow and the pending request show their own state at once; when the server refuses, the
 * toast carries the translated message (the action answers with a translation key, never with the text).
 * The actions and the toast are mocked.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

type Answer = { hasError: boolean; message: string; payload: unknown };
let followAnswer: Answer;
const followUserAction = mock(async (_id: string) => followAnswer);
const unfollowUserAction = mock(async (_id: string) => ({ hasError: false, message: 'ok', payload: null }));
const toastError = mock((_message: string) => {});

mock.module('@/features/user-profile/actions/follow-user.action', () => ({ followUserAction }));
mock.module('@/features/user-profile/actions/unfollow-user.action', () => ({ unfollowUserAction }));
mock.module('sonner', () => ({ toast: { error: toastError, success: () => {} } }));

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import { FollowButton } from '@/features/user-profile/components/follow-button';
import messages from '@/messages/es.json';

const B = messages.userProfile.followButton;

beforeEach(() => {
  followAnswer = { hasError: false, message: 'ok', payload: null };
  followUserAction.mockClear();
  unfollowUserAction.mockClear();
  toastError.mockClear();
});
afterEach(cleanup);

describe('FollowButton', () => {
  it('follows: shows "Siguiendo" at once and calls the action', async () => {
    render(<FollowButton followingId="u2" followingUsername="ana" currentStatus={null} followerCount={3} />);

    fireEvent.click(screen.getByRole('button', { name: B.follow }));

    expect(await screen.findByRole('button', { name: B.following })).toBeTruthy();
    await waitFor(() => expect(followUserAction).toHaveBeenCalledWith('u2'));
  });

  it('unfollows from "Siguiendo"', async () => {
    render(<FollowButton followingId="u2" followingUsername="ana" currentStatus="ACCEPTED" followerCount={3} />);

    fireEvent.click(screen.getByRole('button', { name: B.following }));

    expect(await screen.findByRole('button', { name: B.follow })).toBeTruthy();
    await waitFor(() => expect(unfollowUserAction).toHaveBeenCalledWith('u2'));
  });

  it('shows a pending request as a disabled button', () => {
    render(<FollowButton followingId="u2" followingUsername="ana" currentStatus="PENDING" followerCount={3} />);

    expect(screen.getByRole('button', { name: B.requestSent }).hasAttribute('disabled')).toBe(true);
  });

  it('goes back and shows the translated message when the server refuses', async () => {
    followAnswer = { hasError: true, message: 'userProfile.errors.cannotFollowSelf', payload: null };
    render(<FollowButton followingId="u2" followingUsername="ana" currentStatus={null} followerCount={3} />);

    fireEvent.click(screen.getByRole('button', { name: B.follow }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith(messages.userProfile.errors.cannotFollowSelf));
    expect(await screen.findByRole('button', { name: B.follow })).toBeTruthy();
  });
});
