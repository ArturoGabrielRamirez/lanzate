/**
 * Product image files tests
 *
 * While a saved product is edited, removed or replaced images are NOT deleted from the storage
 * (the database still points to them). After a save the unused ones are deleted; if the form is
 * closed without saving, the files uploaded during the session are deleted instead.
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import type { MediaItem } from '@/features/global/types/media.types';
import { getStaleProductImageUrls } from '@/features/products/utils/get-stale-product-image-urls';
import { getUnsavedProductImageUrls } from '@/features/products/utils/get-unsaved-product-image-urls';

const SUPABASE = 'https://abc.supabase.co';
const file = (name: string) => `${SUPABASE}/storage/v1/object/public/product-images/prod-1/${name}.webp`;
const EXTERNAL = 'https://images.openfoodfacts.org/front.jpg';

let previous: string | undefined;
beforeAll(() => {
  previous = process.env.NEXT_PUBLIC_SUPABASE_URL;
  process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE;
});
afterAll(() => {
  if (previous === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  else process.env.NEXT_PUBLIC_SUPABASE_URL = previous;
});

function image(url: string, status: MediaItem['status'] = 'uploaded'): MediaItem {
  return { id: url, url, position: 0, isPrimary: false, status };
}

describe('getStaleProductImageUrls', () => {
  it('is what the product had and the saved product no longer has (removed or replaced)', () => {
    expect(getStaleProductImageUrls([file('a'), file('b'), file('c')], [file('a'), file('c2')])).toEqual([file('b'), file('c')]);
  });

  it('is empty when every original image is still there', () => {
    expect(getStaleProductImageUrls([file('a')], [file('a'), file('new')])).toEqual([]);
  });

  it('never includes photos from other hosts, which are not ours to delete', () => {
    expect(getStaleProductImageUrls([EXTERNAL, file('a')], [])).toEqual([file('a')]);
  });
});

describe('getUnsavedProductImageUrls', () => {
  it('is what was uploaded in this session and the product does not point to', () => {
    expect(getUnsavedProductImageUrls([file('a')], [image(file('a')), image(file('new'))])).toEqual([file('new')]);
  });

  it('ignores images that did not reach the storage (local, uploading, error)', () => {
    expect(
      getUnsavedProductImageUrls([], [image('blob:x', 'local'), image('blob:y', 'uploading'), image(file('e'), 'error')]),
    ).toEqual([]);
  });

  it('ignores photos from other hosts', () => {
    expect(getUnsavedProductImageUrls([], [image(EXTERNAL)])).toEqual([]);
  });
});
