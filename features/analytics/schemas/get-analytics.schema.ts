/**
 * Analytics Validation Schemas
 *
 * Yup validation schemas for analytics server actions.
 * Validates the common set of filter parameters shared across all analytics queries.
 */

import * as yup from 'yup';

/**
 * Base schema for all analytics action inputs.
 * storeId and period are required; branchId and date range are optional filters.
 */
export const getAnalyticsSchema = yup.object({
  storeId: yup.string().required('El ID de la tienda es obligatorio').trim(),
  period: yup
    .string()
    .oneOf(
      ['7d', '30d', '90d', '1y', 'all', 'custom'],
      'Período inválido. Valores permitidos: 7d, 30d, 90d, 1y, all, custom',
    )
    .required('El período es obligatorio'),
  dateFrom: yup.string().optional(),
  dateTo: yup.string().optional(),
  branchId: yup.string().optional(),
});

export type GetAnalyticsInput = yup.InferType<typeof getAnalyticsSchema>;
