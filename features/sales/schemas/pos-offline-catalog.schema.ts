/**
 * POS Offline Catalog Schema
 *
 * Validation for one page of the offline catalog. The limit is bounded so a single request stays light.
 * It writes nothing.
 */

import * as yup from 'yup'

export const posOfflineCatalogSchema = yup.object({
  storeId: yup.string().required(),
  /** id of the last product of the previous page; null for the first page. */
  cursor: yup.string().nullable().default(null),
  limit: yup.number().integer().min(50).max(500).default(300),
})

export type PosOfflineCatalogInput = yup.InferType<typeof posOfflineCatalogSchema>
