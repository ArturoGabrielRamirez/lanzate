/**
 * MediaManagerDialogs tests
 *
 * The product images, the store creation form and MediaField drew the same camera and editor
 * dialogs with the same handlers. These tests use stubs for both dialogs (the real ones need a
 * camera and canvases) and check what the shared component does with what they report.
 */

import { describe, it, expect, mock } from 'bun:test';

import { render, screen, fireEvent } from '@/__tests__/helpers/render-with-intl';
import type { MediaItem, UseMediaManagerReturn } from '@/features/global/types/media.types';

const editorProps: { aspectRatio?: number; enableBackgroundRemoval?: boolean }[] = [];

mock.module('@/features/global/components/media/camera/camera-dialog', () => ({
  CameraDialog: ({ open, onCapture, title }: { open: boolean; onCapture: (file: File) => void; title?: string }) =>
    open ? <button onClick={() => onCapture(new File(['p'], 'photo.png', { type: 'image/png' }))}>{`camera:${title}`}</button> : null,
}));
mock.module('@/features/global/components/media/editor/image-editor-dialog', () => ({
  ImageEditorDialog: (props: { open: boolean; onEditComplete: (file: File) => void; aspectRatio?: number; enableBackgroundRemoval?: boolean }) => {
    editorProps.push({ aspectRatio: props.aspectRatio, enableBackgroundRemoval: props.enableBackgroundRemoval });
    return props.open ? <button onClick={() => props.onEditComplete(new File(['e'], 'edited.webp', { type: 'image/webp' }))}>editor</button> : null;
  },
}));

const { MediaManagerDialogs } = await import('@/features/global/components/media/media-manager-dialogs');
const { MEDIA_CONFIGS } = await import('@/features/global/types/media.types');

const target: MediaItem = { id: 'a', url: 'blob:x', file: new File(['x'], 'x.png'), position: 0, isPrimary: true, status: 'local' };

function fakeManager(overrides: Partial<UseMediaManagerReturn> = {}) {
  const calls: string[] = [];
  const manager = {
    cameraOpen: true,
    setCameraOpen: (open: boolean) => calls.push(`setCameraOpen:${open}`),
    editorOpen: true,
    setEditorOpen: (open: boolean) => calls.push(`setEditorOpen:${open}`),
    editorTarget: target as MediaItem | null,
    addFiles: (files: File[]) => calls.push(`addFiles:${files[0].name}`),
    replaceItem: (id: string, file: File) => calls.push(`replaceItem:${id}:${file.name}`),
    ...overrides,
  } as unknown as UseMediaManagerReturn;

  return { manager, calls };
}

describe('MediaManagerDialogs', () => {
  it('adds the photo that the camera takes and closes the camera', () => {
    const { manager, calls } = fakeManager();
    render(<MediaManagerDialogs manager={manager} mediaConfig={MEDIA_CONFIGS['product-image']} enableCamera cameraTitle="Foto" />);

    fireEvent.click(screen.getByText('camera:Foto'));

    expect(calls).toEqual(['setCameraOpen:false', 'addFiles:photo.png']);
  });

  it('does not draw the camera unless it is enabled', () => {
    const { manager } = fakeManager();
    render(<MediaManagerDialogs manager={manager} mediaConfig={MEDIA_CONFIGS['product-image']} />);

    expect(screen.queryByText(/camera:/)).toBeNull();
  });

  it('replaces the item that was edited, instead of adding the file at the end', () => {
    const { manager, calls } = fakeManager();
    render(<MediaManagerDialogs manager={manager} mediaConfig={MEDIA_CONFIGS['product-image']} />);

    fireEvent.click(screen.getByText('editor'));

    expect(calls).toEqual(['setEditorOpen:false', 'replaceItem:a:edited.webp']);
  });

  it('draws no editor when no item is being edited, or when the editor is disabled', () => {
    const none = fakeManager({ editorTarget: null });
    const { unmount } = render(<MediaManagerDialogs manager={none.manager} mediaConfig={MEDIA_CONFIGS['product-image']} />);
    expect(screen.queryByText('editor')).toBeNull();
    unmount();

    const disabled = fakeManager();
    render(<MediaManagerDialogs manager={disabled.manager} mediaConfig={MEDIA_CONFIGS['product-image']} enableEditor={false} />);
    expect(screen.queryByText('editor')).toBeNull();
  });

  it('passes the aspect ratio of the image and whether the background can be removed to the editor', () => {
    editorProps.length = 0;
    const { manager } = fakeManager();
    render(<MediaManagerDialogs manager={manager} mediaConfig={MEDIA_CONFIGS['store-banner']} enableBackgroundRemoval={false} />);

    expect(editorProps.at(-1)).toEqual({ aspectRatio: MEDIA_CONFIGS['store-banner'].aspectRatio, enableBackgroundRemoval: false });
  });
});
