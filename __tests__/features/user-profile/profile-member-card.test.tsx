/**
 * ProfileMemberCard
 *
 * The bio in quotes when there is one. Without it the card is never empty: the owner is invited to write
 * one, a visitor sees what the person has done (when there is something to say), and otherwise a neutral line.
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test';

import { render, screen } from '@/__tests__/helpers/render-with-intl';
import messages from '@/messages/es.json';

setDefaultTimeout(30000);

mock.module('@/features/user-profile/actions/update-public-profile.action', () => ({
  updatePublicProfileAction: mock(async () => ({ hasError: false, message: '', payload: null })),
}));

// Radix dialogs ask for requestAnimationFrame / cancelAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle));

const { ProfileMemberCard } = await import('@/features/user-profile/components/profile-member-card');

const M = messages.userProfile.memberCard;
const owner = {
  id: 'u1',
  displayName: null,
  profileBio: null,
  location: null,
  profileIsPublic: true,
  showActivity: true,
  showLocation: true,
  showLikedProducts: true,
  showComments: true,
};

afterEach(cleanup);

describe('ProfileMemberCard', () => {
  it('shows the bio in quotes and the date on the plate', () => {
    render(<ProfileMemberCard label="Miembro desde" since="22 sept 2026" bio="Hola mundo" />);

    expect(screen.getByText('“Hola mundo”')).toBeTruthy();
    expect(screen.getByText('22 sept 2026')).toBeTruthy();
  });

  it('invites the owner to write a description, and the invitation opens the edit dialog', async () => {
    render(<ProfileMemberCard label="Miembro desde" since="22 sept 2026" bio={null} owner={owner} />);

    fireEvent.click(screen.getByRole('button', { name: M.addBio }));

    await waitFor(() => expect(screen.getByText(messages.userProfile.editDialog.title)).toBeTruthy());
  });

  it('shows a visitor what the person has done, only the parts that are not zero', () => {
    render(
      <ProfileMemberCard
        label="Miembro desde"
        since="22 sept 2026"
        bio={null}
        activitySummary={{ reviews: 1, purchases: 5, stores: 0 }}
      />,
    );

    expect(screen.getByText('1 reseña · 5 compras')).toBeTruthy();
  });

  it('shows a neutral line to a visitor when there is nothing to say', () => {
    render(<ProfileMemberCard label="Miembro desde" since="22 sept 2026" bio={null} activitySummary={null} />);

    expect(screen.getByText(M.noBio)).toBeTruthy();
  });

  it('never shows the invitation to someone who is not the owner', () => {
    render(<ProfileMemberCard label="Miembro desde" since="22 sept 2026" bio={null} />);

    expect(screen.queryByRole('button', { name: M.addBio })).toBeNull();
  });
});
