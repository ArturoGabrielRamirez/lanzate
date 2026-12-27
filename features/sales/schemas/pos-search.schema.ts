/**
 * POS Search Schema
 *
 * Validation for the POS product search. `query` has no maximum on purpose:
 * the service truncates it (POS_SEARCH_MAX_QUERY_LENGTH) so a pasted text
 * never ends in an empty list because of validation. It writes nothing.
 */

import * as yup from 'yup'

export const searchPosProductsSchema = yup.object({
  storeId: yup.string().required(),
  branchId: yup.string().nullable().default(null),
  query: yup.string().trim().min(1).required(),
})

export type SearchPosProductsInput = yup.InferType<typeof searchPosProductsSchema>
