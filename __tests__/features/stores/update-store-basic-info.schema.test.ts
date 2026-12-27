/**
 * updateStoreBasicInfoSchema (settings reorganization, stage 7)
 *
 * Input of the "Store details" action: storeId, name (trimmed, 1-100) and description (trimmed,
 * up to 500, optional). Unknown fields such as `subdomain` are dropped with stripUnknown. Errors
 * are message keys (`validation.store.*`), the same ones the create-store form uses.
 */
import { describe, expect, it } from 'bun:test';
import { ValidationError } from 'yup';

import { updateStoreBasicInfoSchema } from '@/features/stores/schemas/update-store-basic-info.schema';

const options = { abortEarly: true, stripUnknown: true } as const;

async function errorOf(input: Record<string, unknown>): Promise<string> {
  try {
    await updateStoreBasicInfoSchema.validate(input, options);
  } catch (error) {
    expect(error).toBeInstanceOf(ValidationError);
    return (error as ValidationError).errors[0]!;
  }
  throw new Error('expected a validation error');
}

describe('updateStoreBasicInfoSchema - valid input', () => {
  it('accepts a name and a description', async () => {
    const result = await updateStoreBasicInfoSchema.validate({ storeId: 's1', name: 'Kiosco', description: 'Vendemos de todo' }, options);
    expect(result).toEqual({ storeId: 's1', name: 'Kiosco', description: 'Vendemos de todo' });
  });

  it('trims the name and the description', async () => {
    const result = await updateStoreBasicInfoSchema.validate({ storeId: 's1', name: '  Kiosco  ', description: '  hola  ' }, options);
    expect(result.name).toBe('Kiosco');
    expect(result.description).toBe('hola');
  });

  it('accepts a name of exactly 100 characters and a description of exactly 500', async () => {
    const result = await updateStoreBasicInfoSchema.validate({ storeId: 's1', name: 'a'.repeat(100), description: 'b'.repeat(500) }, options);
    expect(result.name).toHaveLength(100);
    expect(result.description).toHaveLength(500);
  });

  it('a missing description does not fail', async () => {
    const result = await updateStoreBasicInfoSchema.validate({ storeId: 's1', name: 'Kiosco' }, options);
    expect(result.description).toBeUndefined();
  });

  it('an empty description does not fail (comes out as an empty string)', async () => {
    const result = await updateStoreBasicInfoSchema.validate({ storeId: 's1', name: 'Kiosco', description: '' }, options);
    expect(result.description).toBe('');
  });

  it('a description of only spaces becomes empty', async () => {
    const result = await updateStoreBasicInfoSchema.validate({ storeId: 's1', name: 'Kiosco', description: '    ' }, options);
    expect(result.description).toBe('');
  });
});

describe('updateStoreBasicInfoSchema - rejections and message keys', () => {
  it('rejects an empty name', async () => {
    expect(await errorOf({ storeId: 's1', name: '' })).toBe('validation.store.name.required');
  });

  it('rejects a name of only spaces (trimmed before checking)', async () => {
    expect(await errorOf({ storeId: 's1', name: '     ' })).toBe('validation.store.name.required');
  });

  it('rejects a missing name', async () => {
    expect(await errorOf({ storeId: 's1' })).toBe('validation.store.name.required');
  });

  it('rejects a name of 101 characters', async () => {
    expect(await errorOf({ storeId: 's1', name: 'a'.repeat(101) })).toBe('validation.store.name.max');
  });

  it('rejects a description of 501 characters', async () => {
    expect(await errorOf({ storeId: 's1', name: 'Kiosco', description: 'b'.repeat(501) })).toBe('validation.store.description.max');
  });

  it('rejects a missing storeId', async () => {
    let thrown: unknown = null;
    try {
      await updateStoreBasicInfoSchema.validate({ name: 'Kiosco' }, options);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ValidationError);
  });
});

describe('updateStoreBasicInfoSchema - unknown fields', () => {
  it('drops the subdomain and any other extra field (stripUnknown)', async () => {
    const result = await updateStoreBasicInfoSchema.validate(
      { storeId: 's1', name: 'Kiosco', description: 'x', subdomain: 'otro', isEnabled: false, ownerId: 'evil' },
      options,
    );
    expect(Object.keys(result).sort()).toEqual(['description', 'name', 'storeId']);
    expect('subdomain' in result).toBe(false);
  });

  it('does not validate the dropped subdomain (an invalid one does not fail)', async () => {
    const result = await updateStoreBasicInfoSchema.validate({ storeId: 's1', name: 'Kiosco', subdomain: 'A B!' }, options);
    expect('subdomain' in result).toBe(false);
  });
});
