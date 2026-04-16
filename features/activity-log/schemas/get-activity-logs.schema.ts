import * as yup from 'yup';

/**
 * Get Activity Logs Schema
 *
 * Validation schema for the getActivityLogsAction input.
 */
export const getActivityLogsSchema = yup.object({
  storeId: yup.string().required('Store ID is required'),
  search: yup.string().optional(),
  entityType: yup.string().optional(),
  dateFrom: yup.string().optional(),
  dateTo: yup.string().optional(),
  page: yup.number().integer().positive().required('Page is required'),
  pageSize: yup.number().integer().positive().required('Page size is required'),
});

/**
 * Inferred type from getActivityLogsSchema
 */
export type GetActivityLogsSchemaInput = yup.InferType<typeof getActivityLogsSchema>;
