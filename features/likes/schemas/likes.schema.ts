/**
 * Likes Validation Schemas
 *
 * Yup schemas for the like server action payloads.
 */

import * as yup from 'yup';

export const toggleProductLikeSchema = yup.object({
  productId: yup.string().trim().required(),
});

export const toggleStoreLikeSchema = yup.object({
  storeId: yup.string().trim().required(),
});
