import * as yup from 'yup';

/**
 * Get Activity Logs Schema
 * 
 * Validation schema for the getActivityLogsAction input.
 */
export const getActivityLogsSchema = yup.object({
  storeId: yup.string().required('Store ID is required'),
  entityType: yup.string().optional(),
  dateFrom: yup.string().optional(),
  dateTo: yup.string().optional(),
  limit: yup.number().integer().positive().required('Limit is required'),
  cursor: yup.string().optional(),
});

/**
 * Inferred type from getActivityLogsSchema
 */
export type GetActivityLogsSchemaInput = yup.InferType<typeof getActivityLogsSchema>;
