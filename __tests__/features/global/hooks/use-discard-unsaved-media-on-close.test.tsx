/**
 * useDiscardUnsavedMediaOnClose tests
 *
 * Images are uploaded as soon as they are chosen, long before the product or the store exists, so a
 * creation form that is closed without creating anything left them in the storage. These tests
 * render the hook inside StrictMode and open and close a fake dialog.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';
import { StrictMode, useState } from 'react';

import { render, screen, fireEvent, waitFor } from '@/__tests__/helpers/render-with-intl';
import type { UnsavedMediaFile } from '@/features/global/types/unsaved-media.types';

const deleteCalls: { url: string; uploadType: string }[] = [];

mock.module('@/features/global/actions/media/delete-media.action', () => ({
  deleteMediaAction: async (input: { url: string; uploadType: string }) => {
    deleteCalls.push(input);
    return { hasError: false };
  },
}));

const { useDiscardUnsavedMediaOnClose } = await import('@/features/global/hooks/media/use-discard-unsaved-media-on-close');

const LOGO: UnsavedMediaFile = { url: 'https://abc.supabase.co/storage/v1/object/public/store-logos/uuid/1.png', uploadType: 'store-logo' };
const BANNER: UnsavedMediaFile = { url: 'https://abc.supabase.co/storage/v1/object/public/store-banners/uuid/2.png', uploadType: 'store-banner' };

let discarded = 0;

function Harness({ files, startOpen = true }: { files: UnsavedMediaFile[]; startOpen?: boolean }) {
  const [isOpen, setIsOpen] = useState(startOpen);
  const { markSaved } = useDiscardUnsavedMediaOnClose({
    isOpen,
    getUnsavedFiles: () => files,
    onDiscarded: () => {
      discarded += 1;
    },
  });

  return (
    <div>
      <span data-testid="state">{isOpen ? 'open' : 'closed'}</span>
      <button onClick={() => setIsOpen(true)}>open</button>
      <button onClick={() => setIsOpen(false)}>close</button>
      <button
        onClick={() => {
          markSaved();
          setIsOpen(false);
        }}
      >
        save-and-close
      </button>
    </div>
  );
}

function renderHarness(props: { files: UnsavedMediaFile[]; startOpen?: boolean }) {
  return render(
    <StrictMode>
      <Harness {...props} />
    </StrictMode>,
  );
}

describe('useDiscardUnsavedMediaOnClose', () => {
  beforeEach(() => {
    deleteCalls.length = 0;
    discarded = 0;
  });

  it('deletes the uploaded files once when the dialog is closed without saving', async () => {
    renderHarness({ files: [LOGO, BANNER] });

    fireEvent.click(screen.getByText('close'));

    await waitFor(() => expect(deleteCalls).toHaveLength(2));
    expect(deleteCalls).toEqual([
      { url: LOGO.url, uploadType: 'store-logo' },
      { url: BANNER.url, uploadType: 'store-banner' },
    ]);
    expect(discarded).toBe(1);
  });

  it('keeps the files when the form was saved before the dialog closed', async () => {
    renderHarness({ files: [LOGO] });

    fireEvent.click(screen.getByText('save-and-close'));

    await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('closed'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(deleteCalls).toEqual([]);
    expect(discarded).toBe(0);
  });

  it('deletes nothing, and does not touch the form, when there are no uploaded files', async () => {
    renderHarness({ files: [] });

    fireEvent.click(screen.getByText('close'));

    await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('closed'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(deleteCalls).toEqual([]);
    expect(discarded).toBe(0);
  });

  it('deletes nothing for a dialog that was never opened', async () => {
    renderHarness({ files: [LOGO], startOpen: false });

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(deleteCalls).toEqual([]);
  });

  it('forgets that it was saved when the dialog opens again', async () => {
    renderHarness({ files: [LOGO] });

    fireEvent.click(screen.getByText('save-and-close'));
    await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('closed'));
    fireEvent.click(screen.getByText('open'));
    await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('open'));
    fireEvent.click(screen.getByText('close'));

    await waitFor(() => expect(deleteCalls).toHaveLength(1));
    expect(discarded).toBe(1);
  });
});
