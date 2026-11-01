/**
 * getUploadedStorageUrls tests
 *
 * A creation form that is closed before the product or the store exists has to delete what it
 * uploaded, and only that: not files that are still local, failed, or live in another host.
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import type { MediaItem } from '@/features/global/types/media.types';
import { getUploadedStorageUrls } from '@/features/global/utils/media/get-uploaded-storage-urls';

const SUPABASE = 'https://abc.supabase.co';
const OWN = `${SUPABASE}/storage/v1/object/public/store-logos/uuid/1.png`;

let previous: string | undefined;
beforeAll(() => {
  previous = process.env.NEXT_PUBLIC_SUPABASE_URL;
  process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE;
});
afterAll(() => {
  if (previous === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  else process.env.NEXT_PUBLIC_SUPABASE_URL = previous;
});

const item = (url: string, status: MediaItem['status']): MediaItem => ({ id: url, url, position: 0, isPrimary: false, status });

describe('getUploadedStorageUrls', () => {
  it('is the uploaded files of our storage', () => {
    expect(getUploadedStorageUrls([item(OWN, 'uploaded')])).toEqual([OWN]);
  });

  it('ignores items that never reached the storage (local, uploading, error)', () => {
    expect(getUploadedStorageUrls([item('blob:a', 'local'), item('blob:b', 'uploading'), item(OWN, 'error')])).toEqual([]);
  });

  it('ignores photos of other hosts, like the one found by barcode', () => {
    expect(getUploadedStorageUrls([item('https://images.openfoodfacts.org/front.jpg', 'uploaded')])).toEqual([]);
  });

  it('is empty for an empty list', () => {
    expect(getUploadedStorageUrls([])).toEqual([]);
  });
});
