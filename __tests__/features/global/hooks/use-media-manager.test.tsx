/**
 * useMediaManager tests
 *
 * addFiles started the uploads from inside the state updater. In development React runs an updater
 * twice (StrictMode), so every file was uploaded twice and one copy stayed orphaned in the storage.
 * These tests render the hook inside StrictMode and count the real uploads.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';
import { StrictMode } from 'react';

import { render, screen, fireEvent, waitFor } from '@/__tests__/helpers/render-with-intl';

const uploadCalls: string[] = [];
const deleteCalls: string[] = [];

mock.module('@/features/global/actions/media/upload-media.action', () => ({
  uploadMediaAction: async (formData: FormData) => {
    const file = formData.get('file') as File;
    uploadCalls.push(file.name);
    return { hasError: false, message: 'ok', payload: { url: `https://storage.test/${file.name}`, path: file.name, bucket: 'b' } };
  },
}));
mock.module('@/features/global/actions/media/delete-media.action', () => ({
  deleteMediaAction: async ({ url }: { url: string }) => {
    deleteCalls.push(url);
    return { hasError: false };
  },
}));
mock.module('@/features/global/utils/media/media-validators', () => ({
  validateFile: async () => {},
}));
mock.module('sonner', () => ({ toast: { error: () => {}, success: () => {} } }));

const { useMediaManager } = await import('@/features/global/hooks/media/use-media-manager');
const { MEDIA_CONFIGS } = await import('@/features/global/types/media.types');

if (!URL.createObjectURL) URL.createObjectURL = () => `blob:test/${Math.random()}`;
if (!URL.revokeObjectURL) URL.revokeObjectURL = () => {};

function Harness({ maxItems }: { maxItems?: number }) {
  const manager = useMediaManager({ mediaConfig: MEDIA_CONFIGS['product-image'], entityId: 'store-1', maxItems });

  return (
    <div>
      <button onClick={() => manager.addFiles([new File(['a'], 'a.png', { type: 'image/png' }), new File(['b'], 'b.png', { type: 'image/png' })])}>add</button>
      <button onClick={() => manager.addFiles([new File(['c'], 'c.png', { type: 'image/png' })])}>add-one</button>
      <ul>
        {manager.items.map((item) => (
          <li key={item.id} data-testid="item">{`${item.file?.name}|${item.position}|${item.isPrimary}|${item.status}`}</li>
        ))}
      </ul>
    </div>
  );
}

function renderHarness(maxItems?: number) {
  return render(
    <StrictMode>
      <Harness maxItems={maxItems} />
    </StrictMode>,
  );
}

const texts = () => screen.queryAllByTestId('item').map((li) => li.textContent);

describe('useMediaManager.addFiles', () => {
  beforeEach(() => {
    uploadCalls.length = 0;
    deleteCalls.length = 0;
  });

  it('uploads each file once, even when React runs updaters twice (StrictMode)', async () => {
    renderHarness();

    fireEvent.click(screen.getByText('add'));

    await waitFor(() => expect(texts()).toEqual(['a.png|0|true|uploaded', 'b.png|1|false|uploaded']));
    expect([...uploadCalls].sort()).toEqual(['a.png', 'b.png']);
  });

  it('keeps positions and the main image when files are added in separate calls', async () => {
    renderHarness();

    fireEvent.click(screen.getByText('add'));
    await waitFor(() => expect(texts()).toHaveLength(2));
    fireEvent.click(screen.getByText('add-one'));

    await waitFor(() => expect(texts()).toHaveLength(3));
    expect(texts()[2]).toStartWith('c.png|2|false');
    expect(uploadCalls).toHaveLength(3);
  });

  it('adds only as many files as the limit allows, and uploads only those', async () => {
    renderHarness(1);

    fireEvent.click(screen.getByText('add'));

    await waitFor(() => expect(texts()).toEqual(['a.png|0|true|uploaded']));
    expect(uploadCalls).toEqual(['a.png']);
  });
});
