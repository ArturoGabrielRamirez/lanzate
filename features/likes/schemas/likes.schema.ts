/**
 * Likes Validation Schemas
 *
 * Yup schemas for the like server action payloads.
 */

import * as yup from 'yup';

export const toggleVariantLikeSchema = yup.object({
  variantId: yup.string().trim().required(),
});

export const toggleStoreLikeSchema = yup.object({
  storeId: yup.string().trim().required(),
});
