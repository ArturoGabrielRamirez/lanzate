/**
 * Load Conversation History Validation Schema
 *
 * Validates the input of `loadConversationHistoryAction`.
 */

import * as yup from 'yup';

export const loadConversationHistorySchema = yup.object({
  conversationId: yup.string().trim().required('El ID de conversación es obligatorio'),
});

export type LoadConversationHistoryInput = yup.InferType<typeof loadConversationHistorySchema>;
