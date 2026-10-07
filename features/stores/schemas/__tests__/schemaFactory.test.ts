import { describe, expect, it } from 'vitest';

import {
  createStoreContactSchema,
  createStoreMultiStepSchema,
  createStoreSchema,
} from '@/features/stores/schemas/schemaFactory';

describe('schemaFactory — composed store schemas (createStoreSchema/createStoreMultiStepSchema/createStoreContactSchema share storeBasicInfoSchema + branch.schema.ts fragments)', () => {
  it('createStoreSchema accepts valid basic info', async () => {
    const result = await createStoreSchema().validate({
      name: 'My Store',
      description: 'A description',
      subdomain: 'my-store',
    });
    expect(result.subdomain).toBe('my-store');
  });

  it('createStoreSchema rejects a reserved subdomain', async () => {
    await expect(
      createStoreSchema().validate({ name: 'X', subdomain: 'admin' })
    ).rejects.toThrow();
  });

  it('createStoreMultiStepSchema validates the full wizard payload with empty-string-to-null transforms', async () => {
    const result = await createStoreMultiStepSchema().validate({
      name: 'My Store',
      subdomain: 'my-store',
      phone: '',
      email: '',
      address: '',
      supportsDelivery: true,
      supportsPickup: true,
      storefrontEnabled: true,
    });
    expect(result.phone).toBeNull();
    expect(result.email).toBeNull();
    expect(result.address).toBeNull();
    expect(result.subdomain).toBe('my-store');
  });

  it('createStoreMultiStepSchema rejects a reserved subdomain', async () => {
    await expect(
      createStoreMultiStepSchema().validate({ name: 'X', subdomain: 'www' })
    ).rejects.toThrow();
  });

  it('createStoreContactSchema transforms empty strings to null', async () => {
    const result = await createStoreContactSchema().validate({ phone: '', email: '' });
    expect(result.phone).toBeNull();
    expect(result.email).toBeNull();
  });
});
