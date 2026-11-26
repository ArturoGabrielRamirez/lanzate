/**
 * File type of a digital product
 *
 * The field's placeholder suggests "PDF, ZIP, MP3...", so the seller types short names in any case,
 * and real MIME types (with dots, dashes and pluses) must pass too. Before, only lowercase letters,
 * digits and "/" were accepted and creating a digital product failed with "Invalid file type".
 */

import { describe, expect, it } from 'bun:test';

import { FILE_TYPE_PATTERN } from '@/features/products/schemas/productFields';

describe('FILE_TYPE_PATTERN', () => {
  it.each(['PDF', 'zip', 'MP3', 'application/pdf', 'application/x-zip-compressed', 'image/svg+xml', 'application/vnd.ms-excel'])(
    'accepts %s',
    (value) => {
      expect(FILE_TYPE_PATTERN.test(value)).toBe(true);
    },
  );

  it.each(['', ' pdf', 'pdf ', 'a/b/c', '/pdf', 'pdf/', '<script>', 'my file'])('rejects %p', (value) => {
    expect(FILE_TYPE_PATTERN.test(value)).toBe(false);
  });
});
