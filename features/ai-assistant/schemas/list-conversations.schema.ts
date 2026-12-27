/**
 * List Conversations Validation Schema
 *
 * Validates the input of `listConversationsAction`.
 */

import * as yup from 'yup';

export const listConversationsSchema = yup.object({
  storeId: yup.string().trim().required('El ID de tienda es obligatorio'),
});

export type ListConversationsInput = yup.InferType<typeof listConversationsSchema>;
