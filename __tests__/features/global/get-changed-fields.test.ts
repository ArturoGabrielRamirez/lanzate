/**
 * getChangedFields tests
 *
 * Verify the comparison used to describe what an edit changed in the activity log:
 * only keys present in the update count, and equivalent values (number vs Decimal,
 * empty string vs null) are not reported as changes.
 */

import { describe, expect, it } from 'bun:test';

import { getChangedFields, toFieldsChangedDetail } from '@/features/global/utils/get-changed-fields';

describe('getChangedFields', () => {
  it('lists only the keys that changed', () => {
    expect(getChangedFields({ price: 100, sku: 'A' }, { price: 120, sku: 'A' }, ['price', 'sku'])).toEqual(['price']);
  });

  it('ignores keys missing from the update', () => {
    expect(getChangedFields({ price: 100, sku: 'A' }, { price: 120 }, ['price', 'sku'])).toEqual(['price']);
  });

  it('treats a Decimal and the same number as equal', () => {
    const decimal = { toNumber: () => 3500 };
    expect(getChangedFields({ price: decimal }, { price: 3500 }, ['price'])).toEqual([]);
  });

  it('treats null, undefined-equivalent and empty string as the same empty value', () => {
    expect(getChangedFields({ barcode: null }, { barcode: '' }, ['barcode'])).toEqual([]);
  });

  it('returns nothing when there is no before state', () => {
    expect(getChangedFields(null, { price: 1 }, ['price'])).toEqual([]);
  });
});

describe('toFieldsChangedDetail', () => {
  it('builds the translatable detail', () => {
    expect(toFieldsChangedDetail(['price', 'sku'])).toEqual({ key: 'fieldsChanged', params: { fields: 'price,sku' } });
  });

  it('returns undefined when nothing changed', () => {
    expect(toFieldsChangedDetail([])).toBeUndefined();
  });
});
