/**
 * Media item helpers tests
 *
 * Editing an image that is already uploaded replaces its file: the item has to keep its place and
 * its role, go back to the old image when the upload fails, and tell which files of the storage are
 * no longer needed. These tests cover the pure helpers behind that.
 */

import { describe, it, expect } from 'bun:test';

import type { MediaItem } from '@/features/global/types/media.types';
import { canEditMediaItem } from '@/features/global/utils/media/can-edit-media-item';
import { getSavedUrlsOfItem } from '@/features/global/utils/media/get-saved-urls-of-item';
import { isOwnStorageUrl } from '@/features/global/utils/media/is-own-storage-url';
import { removeMediaItem } from '@/features/global/utils/media/remove-media-item';
import { replaceMediaItem, revertMediaReplacement } from '@/features/global/utils/media/replace-media-item';

const SUPABASE = 'https://abc.supabase.co';
const OWN = `${SUPABASE}/storage/v1/object/public/product-images/store-1/1-a.webp`;
const OWN_2 = `${SUPABASE}/storage/v1/object/public/product-images/store-1/2-b.webp`;

function item(overrides: Partial<MediaItem> & { id: string }): MediaItem {
  return { url: OWN, position: 0, isPrimary: false, status: 'uploaded', altText: '', ...overrides };
}

const file = new File(['x'], 'edited.webp', { type: 'image/webp' });

describe('isOwnStorageUrl', () => {
  it('accepts public files of our own storage', () => {
    expect(isOwnStorageUrl(OWN, SUPABASE)).toBe(true);
  });

  it('rejects other hosts, object URLs, garbage and a missing configuration', () => {
    expect(isOwnStorageUrl('https://images.openfoodfacts.org/a.jpg', SUPABASE)).toBe(false);
    expect(isOwnStorageUrl('blob:http://localhost:3000/abc', SUPABASE)).toBe(false);
    expect(isOwnStorageUrl('not a url', SUPABASE)).toBe(false);
    expect(isOwnStorageUrl(OWN, undefined)).toBe(false);
    expect(isOwnStorageUrl(`${SUPABASE}/rest/v1/table`, SUPABASE)).toBe(false);
  });
});

describe('canEditMediaItem', () => {
  it('is true for an item that still has its file', () => {
    expect(canEditMediaItem(item({ id: 'a', status: 'local', url: 'blob:x', file }))).toBe(true);
  });

  it('is false for an uploaded item of another host or without a usable url', () => {
    expect(canEditMediaItem(item({ id: 'a', url: 'https://images.openfoodfacts.org/a.jpg' }))).toBe(false);
    expect(canEditMediaItem(item({ id: 'a', status: 'error', url: 'blob:x' }))).toBe(false);
  });
});

describe('replaceMediaItem', () => {
  const list = [
    item({ id: 'a', position: 0, isPrimary: true, altText: 'front', cropCoords: { x: 1, y: 1, width: 1, height: 1, scale: 1 } }),
    item({ id: 'b', position: 1 }),
  ];

  it('keeps the id, position, main flag and alt text, and waits to be uploaded', () => {
    const [first, second] = replaceMediaItem(list, 'a', file, 'blob:new');

    expect(first).toMatchObject({ id: 'a', position: 0, isPrimary: true, altText: 'front', url: 'blob:new', status: 'local', file });
    expect(second).toBe(list[1]);
  });

  it('drops the crop coordinates, because the edited file is already cropped', () => {
    expect(replaceMediaItem(list, 'a', file, 'blob:new')[0].cropCoords).toBeNull();
  });

  it('remembers the item as it was, to go back to it', () => {
    const [first] = replaceMediaItem(list, 'a', file, 'blob:new');

    expect(first.replaced).toMatchObject({ id: 'a', url: OWN, status: 'uploaded' });
  });

  it('keeps the oldest snapshot when it is replaced again before the upload ends', () => {
    const once = replaceMediaItem(list, 'a', file, 'blob:one');
    const twice = replaceMediaItem(once, 'a', file, 'blob:two');

    expect(twice[0].url).toBe('blob:two');
    expect(twice[0].replaced?.url).toBe(OWN);
    expect(twice[0].replaced?.replaced).toBeUndefined();
  });

  it('does nothing for an id that is not in the list', () => {
    expect(replaceMediaItem(list, 'zzz', file, 'blob:new')).toEqual(list);
  });
});

describe('revertMediaReplacement', () => {
  it('goes back to the uploaded image with its original data', () => {
    const list = [item({ id: 'a', isPrimary: true, position: 0 })];
    const replaced = replaceMediaItem(list, 'a', file, 'blob:new');

    expect(revertMediaReplacement(replaced, 'a')).toEqual(list);
  });

  it('leaves an item that was not replaced as it is', () => {
    const list = [item({ id: 'a' })];

    expect(revertMediaReplacement(list, 'a')).toEqual(list);
  });
});

describe('removeMediaItem', () => {
  it('renumbers the positions', () => {
    const { items, removed } = removeMediaItem(
      [item({ id: 'a', position: 0, isPrimary: true }), item({ id: 'b', position: 1 }), item({ id: 'c', position: 2 })],
      'b',
    );

    expect(removed?.id).toBe('b');
    expect(items.map((i) => [i.id, i.position])).toEqual([['a', 0], ['c', 1]]);
  });

  it('makes the first one the main image when the main one is removed', () => {
    const { items } = removeMediaItem([item({ id: 'a', position: 0, isPrimary: true }), item({ id: 'b', position: 1 })], 'a');

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id: 'b', position: 0, isPrimary: true });
  });

  it('returns the same list and no removed item for an unknown id', () => {
    const list = [item({ id: 'a' })];
    const result = removeMediaItem(list, 'zzz');

    expect(result.removed).toBeNull();
    expect(result.items).toBe(list);
  });
});

describe('getSavedUrlsOfItem', () => {
  const original = process.env.NEXT_PUBLIC_SUPABASE_URL;

  it('is the uploaded file of the item', () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE;
    expect(getSavedUrlsOfItem(item({ id: 'a' }))).toEqual([OWN]);
    process.env.NEXT_PUBLIC_SUPABASE_URL = original;
  });

  it('includes the file it had before while a replacement is uploading, but not the object URL', () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE;
    const replaced = replaceMediaItem([item({ id: 'a', url: OWN_2 })], 'a', file, 'blob:new')[0];

    expect(getSavedUrlsOfItem(replaced)).toEqual([OWN_2]);
    process.env.NEXT_PUBLIC_SUPABASE_URL = original;
  });

  it('is empty for files that never reached our storage', () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE;
    expect(getSavedUrlsOfItem(item({ id: 'a', status: 'local', url: 'blob:x' }))).toEqual([]);
    expect(getSavedUrlsOfItem(item({ id: 'a', url: 'https://images.openfoodfacts.org/a.jpg' }))).toEqual([]);
    process.env.NEXT_PUBLIC_SUPABASE_URL = original;
  });
});
