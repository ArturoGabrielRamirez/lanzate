/**
 * UserProfileNotFound
 *
 * The shared "not found" state with the profile's own texts (no hardcoded language), and a way home.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, render, screen } from '@/__tests__/helpers/render-with-intl';
import { UserProfileNotFound } from '@/features/user-profile/components/user-profile-not-found';
import messages from '@/messages/es.json';

afterEach(cleanup);

describe('UserProfileNotFound', () => {
  it('says the profile was not found with its own texts, and offers the way home', () => {
    render(<UserProfileNotFound />);

    expect(screen.getByText(messages.userProfile.notFound.title)).toBeTruthy();
    expect(screen.getByText(messages.userProfile.notFound.description)).toBeTruthy();
    expect(screen.getByRole('link', { name: messages.global.notFoundState.backHome })).toBeTruthy();
  });
});
