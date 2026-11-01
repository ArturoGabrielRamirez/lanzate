/**
 * useStoreMediaSlot tests
 *
 * A slot is the logo or the cover of an existing store. Choosing a file uploads it, saves its URL
 * in the store, takes it out of the list WITHOUT deleting it (it is the store's now), deletes the
 * image the store had before, and tells the caller. These tests render the hook inside StrictMode.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';
import { StrictMode } from 'react';

import { render, screen, fireEvent, waitFor } from '@/__tests__/helpers/render-with-intl';

const SUPABASE = 'https://abc.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE;
const PREVIOUS = `${SUPABASE}/storage/v1/object/public/store-logos/store-1/old.webp`;

const saveCalls: { storeId: string; input: Record<string, unknown> }[] = [];
const deleteCalls: { url: string; uploadType: string }[] = [];
const errors: string[] = [];
let saveFails = false;
let refreshes = 0;
let uploadCount = 0;

mock.module('@/features/global/actions/media/upload-media.action', () => ({
  uploadMediaAction: async (formData: FormData) => {
    uploadCount += 1;
    const file = formData.get('file') as File;
    return { hasError: false, message: 'ok', payload: { url: `${SUPABASE}/storage/v1/object/public/store-logos/store-1/${file.name}`, path: file.name, bucket: 'store-logos' } };
  },
}));
mock.module('@/features/global/actions/media/delete-media.action', () => ({
  deleteMediaAction: async (input: { url: string; uploadType: string }) => {
    deleteCalls.push(input);
    return { hasError: false };
  },
}));
mock.module('@/features/stores/actions/update-store-media.action', () => ({
  updateStoreMediaAction: async (storeId: string, input: Record<string, unknown>) => {
    saveCalls.push({ storeId, input });
    return saveFails ? { hasError: true, message: 'x' } : { hasError: false };
  },
}));
mock.module('next/navigation', () => ({
  useRouter: () => ({ refresh: () => refreshes++, push: () => {}, replace: () => {}, back: () => {}, forward: () => {}, prefetch: () => {} }),
}));
mock.module('@/features/global/utils/media/media-validators', () => ({ validateFile: async () => {} }));
mock.module('sonner', () => ({ toast: { error: (message: string) => errors.push(message), success: () => {} } }));

const { useStoreMediaSlot } = await import('@/features/stores/hooks/use-store-media-slot');

if (!URL.createObjectURL) URL.createObjectURL = () => `blob:test/${Math.random()}`;
if (!URL.revokeObjectURL) URL.revokeObjectURL = () => {};

const saved: string[] = [];

function Harness({ mediaType }: { mediaType: 'logo' | 'cover' }) {
  const slot = useStoreMediaSlot({ storeId: 'store-1', mediaType, currentImageUrl: PREVIOUS, onSaved: (url) => saved.push(url) });

  return (
    <div>
      <input data-testid="input" {...slot.fileInputProps} />
      <span data-testid="items">{slot.manager.items.length}</span>
      <span data-testid="accept">{slot.fileInputProps.accept}</span>
      <button onClick={() => slot.uploadFile(new File(['x'], 'new.png', { type: 'image/png' }))}>add</button>
      <span data-testid="preview">{slot.previewDialogProps ? 'open' : 'none'}</span>
      <button onClick={() => slot.previewDialogProps?.onCropCoordsComplete?.({ x: 0.1, y: 0.2, width: 0.5, height: 0.5, scale: 2 })}>confirm</button>
      <button onClick={() => slot.previewDialogProps?.onOpenChange(false)}>cancel</button>
    </div>
  );
}

function renderSlot(mediaType: 'logo' | 'cover') {
  return render(
    <StrictMode>
      <Harness mediaType={mediaType} />
    </StrictMode>,
  );
}

describe('useStoreMediaSlot', () => {
  beforeEach(() => {
    saveCalls.length = 0;
    deleteCalls.length = 0;
    errors.length = 0;
    saved.length = 0;
    saveFails = false;
    refreshes = 0;
    uploadCount = 0;
  });

  it('saves the uploaded logo in the store, deletes the previous one and keeps the new file', async () => {
    renderSlot('logo');

    fireEvent.click(screen.getByText('add'));

    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saveCalls).toHaveLength(1);
    expect(saveCalls[0].storeId).toBe('store-1');
    expect(Object.keys(saveCalls[0].input)).toEqual(['logoUrl', 'logoCrop']);
    // Only the previous image is deleted, never the file that was just saved
    expect(deleteCalls).toEqual([{ url: PREVIOUS, uploadType: 'store-logo' }]);
    // The page is refreshed so it shows the new image instead of the one that was just deleted
    expect(refreshes).toBe(1);
    // The item is out of the list, and onSaved got the new URL
    expect(screen.getByTestId('items').textContent).toBe('0');
    expect(saved[0]).toContain('new.png');
  });

  it('saves a cover under coverImage and deletes the previous one as a banner', async () => {
    renderSlot('cover');

    fireEvent.click(screen.getByText('add'));

    await waitFor(() => expect(saved).toHaveLength(1));
    expect(Object.keys(saveCalls[0].input)).toEqual(['coverImage', 'bannerCrop']);
    expect(deleteCalls[0].uploadType).toBe('store-banner');
  });

  it('shows an error and deletes nothing when the store cannot be updated', async () => {
    saveFails = true;
    renderSlot('logo');

    fireEvent.click(screen.getByText('add'));

    await waitFor(() => expect(errors).toHaveLength(1));
    expect(saved).toEqual([]);
    expect(deleteCalls).toEqual([]);
    expect(refreshes).toBe(0);
  });

  it('does not upload or save a chosen file until it is confirmed: it only opens the frame dialog', async () => {
    renderSlot('logo');

    fireEvent.change(screen.getByTestId('input'), { target: { files: [new File(['x'], 'chosen.png', { type: 'image/png' })] } });

    await waitFor(() => expect(screen.getByTestId('preview').textContent).toBe('open'));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(uploadCount).toBe(0);
    expect(saveCalls).toEqual([]);
    expect(deleteCalls).toEqual([]);
  });

  it('uploads and saves the chosen file with its frame once it is confirmed', async () => {
    renderSlot('logo');

    fireEvent.change(screen.getByTestId('input'), { target: { files: [new File(['x'], 'chosen.png', { type: 'image/png' })] } });
    await waitFor(() => expect(screen.getByTestId('preview').textContent).toBe('open'));
    fireEvent.click(screen.getByText('confirm'));

    await waitFor(() => expect(saved).toHaveLength(1));
    expect(screen.getByTestId('preview').textContent).toBe('none');
    expect(uploadCount).toBe(1);
    expect(saveCalls[0].input).toMatchObject({ logoCrop: { x: 0.1, y: 0.2, width: 0.5, height: 0.5, scale: 2 } });
    expect(deleteCalls).toEqual([{ url: PREVIOUS, uploadType: 'store-logo' }]);
  });

  it('changes nothing when the frame dialog is cancelled', async () => {
    renderSlot('logo');

    fireEvent.change(screen.getByTestId('input'), { target: { files: [new File(['x'], 'chosen.png', { type: 'image/png' })] } });
    await waitFor(() => expect(screen.getByTestId('preview').textContent).toBe('open'));
    fireEvent.click(screen.getByText('cancel'));

    await waitFor(() => expect(screen.getByTestId('preview').textContent).toBe('none'));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(uploadCount).toBe(0);
    expect(saveCalls).toEqual([]);
    expect(deleteCalls).toEqual([]);
    expect(saved).toEqual([]);
  });

  it('clears the old frame when a file with no frame is saved (it was edited elsewhere)', async () => {
    renderSlot('logo');

    fireEvent.click(screen.getByText('add'));

    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saveCalls[0].input).toEqual({ logoUrl: expect.stringContaining('new.png'), logoCrop: null });
  });

  it('accepts the file types of the logo or the banner on its hidden input', () => {
    renderSlot('logo');
    expect(screen.getByTestId('accept').textContent).toContain('image/');
  });
});
