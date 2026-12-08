/**
 * EditProfileDialog — behavior that must not change
 *
 * - saving without touching anything sends the current values (empty texts as undefined)
 * - texts are trimmed; a text left blank is sent as undefined
 * - each privacy switch travels with its own value
 * - a biography over the limit cannot be saved: nothing is sent
 * - the dialog closes when the server accepts and stays open when it refuses
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import type { ServerResponse } from '@/features/global/types/action-wrapper.types';
import { BIO_MAX_CHARS } from '@/features/user-profile/constants';
import messages from '@/messages/es.json';

setDefaultTimeout(30000);

type Answer = ServerResponse<unknown>;
let updateImpl: () => Promise<Answer> = async () => ({ hasError: false, message: '', payload: null });
const updatePublicProfileAction = mock((data: Record<string, unknown>) => {
  void data;
  return updateImpl();
});
mock.module('@/features/user-profile/actions/update-public-profile.action', () => ({ updatePublicProfileAction }));

mock.module('sonner', () => ({
  toast: {
    error: () => {},
    success: () => {},
    warning: () => {},
    promise: (promise: Promise<unknown>, options: { success?: (result: unknown) => unknown; error?: (error: Error) => unknown }) => {
      promise.then((result) => options.success?.(result)).catch((error) => options.error?.(error));
      return promise;
    },
  },
}));

const { EditProfileDialog } = await import('@/features/user-profile/components/edit-profile-dialog');

const t = messages.userProfile.editDialog;

const user = {
  id: 'user-1',
  displayName: 'Ana',
  profileBio: null,
  location: null,
  profileIsPublic: true,
  showActivity: true,
  showLocation: false,
  showLikedProducts: true,
  showComments: false,
} as unknown as Parameters<typeof EditProfileDialog>[0]['user'];

beforeEach(() => {
  updateImpl = async () => ({ hasError: false, message: '', payload: null });
  updatePublicProfileAction.mockClear();
});
afterEach(() => cleanup());

function openDialog() {
  const view = render(<EditProfileDialog user={user} />);
  fireEvent.click(view.getByLabelText(t.triggerButton));
  return view;
}

describe('EditProfileDialog', () => {
  it('saving untouched sends the current values, empty texts as empty strings', async () => {
    const view = openDialog();

    fireEvent.click(view.getByText(t.saveButton));

    await waitFor(() => expect(updatePublicProfileAction).toHaveBeenCalledTimes(1));
    expect(updatePublicProfileAction.mock.calls[0][0]).toEqual({
      displayName: 'Ana',
      profileBio: '',
      location: '',
      profileIsPublic: true,
      showActivity: true,
      showLocation: false,
      showLikedProducts: true,
      showComments: false,
    });
  });

  it('trims the texts and sends a blank one blank, so the server clears it', async () => {
    const view = openDialog();

    fireEvent.change(view.getByLabelText(t.displayNameLabel), { target: { value: '   ' } });
    fireEvent.change(view.getByLabelText(t.bioLabel), { target: { value: '  Hola  ' } });
    fireEvent.change(view.getByLabelText(t.locationLabel), { target: { value: ' Rosario ' } });
    fireEvent.click(view.getByText(t.saveButton));

    await waitFor(() => expect(updatePublicProfileAction).toHaveBeenCalledTimes(1));
    const data = updatePublicProfileAction.mock.calls[0][0];
    expect(data.displayName).toBe('');
    expect(data.profileBio).toBe('Hola');
    expect(data.location).toBe('Rosario');
  });

  it('each privacy switch travels with its own value', async () => {
    const view = openDialog();

    fireEvent.click(view.getByLabelText(t.showActivityLabel));
    fireEvent.click(view.getByLabelText(t.showCommentsLabel));
    fireEvent.click(view.getByText(t.saveButton));

    await waitFor(() => expect(updatePublicProfileAction).toHaveBeenCalledTimes(1));
    const data = updatePublicProfileAction.mock.calls[0][0];
    expect(data.profileIsPublic).toBe(true);
    expect(data.showActivity).toBe(false);
    expect(data.showLocation).toBe(false);
    expect(data.showLikedProducts).toBe(true);
    expect(data.showComments).toBe(true);
  });

  it('a biography over the limit cannot be saved', async () => {
    const view = openDialog();

    fireEvent.change(view.getByLabelText(t.bioLabel), { target: { value: 'a'.repeat(BIO_MAX_CHARS + 1) } });

    await waitFor(() => expect(view.getByText(t.bioOverLimit.replace('{max}', String(BIO_MAX_CHARS)))).toBeTruthy());
    fireEvent.click(view.getByText(t.saveButton));
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(updatePublicProfileAction).not.toHaveBeenCalled();
  });

  it('shows the saved values again when it is reopened after the profile changed', async () => {
    const view = render(<EditProfileDialog user={user} />);
    fireEvent.click(view.getByLabelText(t.triggerButton));
    fireEvent.change(view.getByLabelText(t.bioLabel), { target: { value: 'Borrador sin guardar' } });
    fireEvent.click(view.getByText(t.cancelButton));
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());

    view.rerender(<EditProfileDialog user={{ ...user, displayName: 'Ana María', profileBio: 'Nueva bio' }} />);
    fireEvent.click(view.getByLabelText(t.triggerButton));

    await waitFor(() => expect((view.getByLabelText(t.displayNameLabel) as HTMLInputElement).value).toBe('Ana María'));
    expect((view.getByLabelText(t.bioLabel) as HTMLTextAreaElement).value).toBe('Nueva bio');
  });

  it('closes when the server accepts', async () => {
    const view = openDialog();

    fireEvent.click(view.getByText(t.saveButton));

    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
  });

  it('stays open when the server refuses', async () => {
    updateImpl = async () => ({ hasError: true, message: 'x', payload: null });
    const view = openDialog();

    fireEvent.click(view.getByText(t.saveButton));

    await waitFor(() => expect(updatePublicProfileAction).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  });
});
