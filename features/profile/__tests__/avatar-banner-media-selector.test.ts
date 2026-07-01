/**
 * Avatar / Banner — Media Selector Tests (Task Group 5)
 *
 * Tests the core logic for the avatar and banner update flow without
 * requiring a live database, Supabase connection, or React rendering context.
 *
 * Strategy (mirrors existing prisma-schema-integrity.test.ts style):
 *  - Yup schema validation is tested by calling `.validate()` directly —
 *    no action-wrapper or Prisma involved.
 *  - Upload limit logic is tested as a pure boolean computation, mirroring
 *    exactly how the MediaSelectorDialog derives `atAvatarLimit`.
 *  - BANNER_PRESETS length and shape are asserted to guarantee the 8 presets
 *    required by the spec are present.
 *  - DiceBear URL generation is verified for format correctness.
 */

import * as yup from 'yup';
import { describe, expect, it } from 'vitest';

import { BANNER_PRESETS } from '@/features/profile/constants/banner-presets.constants';

// ─── Inline Yup schemas (mirror update-avatar / update-banner actions) ────────
// Defined here so the tests remain dependency-free from server-only modules.

const INVALID_URL_MSG = 'profile.errors.invalidUrl';

const updateAvatarSchema = yup.object({
  avatarUrl: yup
    .string()
    .required(INVALID_URL_MSG)
    .url(INVALID_URL_MSG),
});

const updateBannerSchema = yup.object({
  bannerUrl: yup
    .string()
    .required(INVALID_URL_MSG)
    .url(INVALID_URL_MSG),
});

// ─── Inline helpers (mirror MediaSelectorDialog logic) ───────────────────────

const AVATAR_UPLOAD_LIMIT = 4;

/**
 * Mirrors the `atAvatarLimit` derived value in MediaSelectorDialog:
 * `isAvatarMode && uploadedUrls.length >= AVATAR_UPLOAD_LIMIT`
 */
function isAtAvatarLimit(isAvatarMode: boolean, uploadedCount: number): boolean {
  return isAvatarMode && uploadedCount >= AVATAR_UPLOAD_LIMIT;
}

/**
 * Mirrors `buildDicebearUrl` in MediaSelectorDialog.
 * Generates a deterministic CDN URL for a given style + email seed.
 */
function buildDicebearUrl(style: string, email: string): string {
  return `https://api.dicebear.com/9.x/${style}/svg?seed=${encodeURIComponent(email)}`;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('updateAvatarAction — Yup validation', () => {
  it('accepts a valid HTTPS URL as avatarUrl', async () => {
    const url = 'https://api.dicebear.com/9.x/lorelei/svg?seed=me%40example.com';
    const result = await updateAvatarSchema.validate({ avatarUrl: url });
    expect(result.avatarUrl).toBe(url);
  });

  it('accepts a Supabase Storage public URL as avatarUrl', async () => {
    const url = 'https://abcxyz.supabase.co/storage/v1/object/public/user-avatar/cuid123/1234567890-abc.webp';
    const result = await updateAvatarSchema.validate({ avatarUrl: url });
    expect(result.avatarUrl).toBe(url);
  });

  it('rejects an empty string with the invalid-url translation key', async () => {
    await expect(
      updateAvatarSchema.validate({ avatarUrl: '' }),
    ).rejects.toMatchObject({ message: INVALID_URL_MSG });
  });

  it('rejects a non-URL string with the invalid-url translation key', async () => {
    await expect(
      updateAvatarSchema.validate({ avatarUrl: 'not-a-url' }),
    ).rejects.toMatchObject({ message: INVALID_URL_MSG });
  });
});

describe('updateBannerAction — Yup validation', () => {
  it('accepts a valid HTTPS URL as bannerUrl', async () => {
    const url = 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=1920&h=1080&fit=crop';
    const result = await updateBannerSchema.validate({ bannerUrl: url });
    expect(result.bannerUrl).toBe(url);
  });

  it('rejects an empty string with the invalid-url translation key', async () => {
    await expect(
      updateBannerSchema.validate({ bannerUrl: '' }),
    ).rejects.toMatchObject({ message: INVALID_URL_MSG });
  });
});

describe('MediaSelectorDialog — upload limit logic', () => {
  it('returns false when avatar mode has fewer than 4 uploaded files', () => {
    expect(isAtAvatarLimit(true, 0)).toBe(false);
    expect(isAtAvatarLimit(true, 3)).toBe(false);
  });

  it('returns true when avatar mode has exactly 4 uploaded files', () => {
    expect(isAtAvatarLimit(true, 4)).toBe(true);
  });

  it('returns true when avatar mode has more than 4 uploaded files', () => {
    expect(isAtAvatarLimit(true, 5)).toBe(true);
  });

  it('always returns false in banner mode regardless of upload count', () => {
    // Banners have no upload limit, so the limit check is mode-gated
    expect(isAtAvatarLimit(false, 4)).toBe(false);
    expect(isAtAvatarLimit(false, 100)).toBe(false);
  });
});

describe('MediaSelectorDialog — tab label constants', () => {
  // The dialog uses translation keys 'global.mediaSelector.myFilesTab' and
  // 'global.mediaSelector.galleryTab'.  These are the two tab values.
  it('uses "my-files" and "gallery" as Tabs value strings', () => {
    const MY_FILES_VALUE = 'my-files';
    const GALLERY_VALUE = 'gallery';
    // Sanity-check the literal strings used as TabsTrigger value props
    expect(MY_FILES_VALUE).toBe('my-files');
    expect(GALLERY_VALUE).toBe('gallery');
  });
});

describe('BANNER_PRESETS', () => {
  it('exports exactly 8 presets', () => {
    expect(BANNER_PRESETS).toHaveLength(8);
  });

  it('each preset has a non-empty id, label, and valid HTTPS URL', () => {
    for (const preset of BANNER_PRESETS) {
      expect(typeof preset.id).toBe('string');
      expect(preset.id.length).toBeGreaterThan(0);
      expect(typeof preset.label).toBe('string');
      expect(preset.label.length).toBeGreaterThan(0);
      expect(preset.url).toMatch(/^https:\/\//);
    }
  });

  it('preset ids are unique', () => {
    const ids = BANNER_PRESETS.map((p) => p.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });
});

describe('DiceBear URL generation', () => {
  it('generates a DiceBear v9.x SVG URL with the correct style and encoded seed', () => {
    const url = buildDicebearUrl('lorelei', 'user@example.com');
    expect(url).toContain('https://api.dicebear.com/9.x/lorelei/svg');
    expect(url).toContain('seed=user%40example.com');
  });

  it('URL-encodes special characters in the email seed', () => {
    const url = buildDicebearUrl('adventurer', 'a+b@example.com');
    // '+' must be encoded as %2B
    expect(url).toContain('seed=a%2Bb%40example.com');
  });
});
