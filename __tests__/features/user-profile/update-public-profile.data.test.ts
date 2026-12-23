/**
 * updatePublicProfileData
 *
 * Prisma ignores `undefined`, so a text the person cleared has to reach it as an explicit null. Untouched
 * (undefined) fields stay out of the update; texts are saved trimmed.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

const update = mock(async (_args: { data: Record<string, unknown> }) => ({ id: 'u1' }));
mock.module('@/features/core', () => ({ prisma: { user: { update } } }));

const { updatePublicProfileData } = await import('@/features/user-profile/data/update-public-profile.data');

describe('updatePublicProfileData', () => {
  beforeEach(() => update.mockClear());

  it('clears a text left blank (null), so the old one does not stay', async () => {
    await updatePublicProfileData('u1', { displayName: '', profileBio: '   ', location: '' });

    expect(update.mock.calls[0][0].data).toMatchObject({ displayName: null, profileBio: null, location: null });
  });

  it('saves the texts trimmed', async () => {
    await updatePublicProfileData('u1', { displayName: '  Ana ', profileBio: ' Hola ', location: ' Rosario ' });

    expect(update.mock.calls[0][0].data).toMatchObject({ displayName: 'Ana', profileBio: 'Hola', location: 'Rosario' });
  });

  it('leaves out of the change what was not sent', async () => {
    await updatePublicProfileData('u1', { showActivity: false });

    const { data } = update.mock.calls[0][0];
    expect(data.showActivity).toBe(false);
    expect(data.displayName).toBeUndefined();
    expect(data.profileBio).toBeUndefined();
    expect(data.location).toBeUndefined();
  });
});
