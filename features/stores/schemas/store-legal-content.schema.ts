/**
 * Store Legal Content Schema
 *
 * Yup validation schema for publishing per-store legal content.
 * Used by updateStoreLegalContentAction before writing to the database.
 */
import * as yup from 'yup';

export const updateStoreLegalContentSchema = yup.object({
    storeId: yup.string().required(),
    content: yup.string().required().min(1),
});

export type UpdateStoreLegalContentInput = yup.InferType<typeof updateStoreLegalContentSchema>;
