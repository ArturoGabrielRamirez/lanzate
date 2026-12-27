import * as yup from 'yup';

import { storeBasicInfoSchema } from '@/features/stores/schemas/store.schema';

/**
 * Input of updateStoreBasicInfoAction. Reuses the name and description rules (and message keys)
 * of the create-store form. The subdomain is deliberately absent: it cannot be edited here.
 */
export const updateStoreBasicInfoSchema = yup.object({
  storeId: yup.string().required(),
  name: storeBasicInfoSchema.fields.name as yup.StringSchema<string>,
  description: storeBasicInfoSchema.fields.description as yup.StringSchema<string | undefined>,
});

export type UpdateStoreBasicInfoInput = yup.InferType<typeof updateStoreBasicInfoSchema>;
