/**
 * AI Chat Request Validation Schema
 *
 * Validates the request body for the POST /api/ai/chat streaming Route Handler.
 * Uses Yup for runtime validation with TypeScript type inference.
 */

import * as yup from 'yup';

export const aiChatRequestSchema = yup.object({
  /**
   * Optional conversation ID. When provided, messages are appended to the
   * existing conversation. When omitted, a new conversation is created.
   */
  conversationId: yup.string().optional(),

  /**
   * The user's chat message. Must be between 1 and 4000 characters.
   */
  message: yup
    .string()
    .min(1, 'El mensaje no puede estar vacío')
    .max(4000, 'El mensaje no puede superar los 4000 caracteres')
    .required('El mensaje es obligatorio'),

  /**
   * The ID of the store context for this conversation.
   * Verified server-side to belong to the authenticated user.
   */
  storeId: yup.string().required('El ID de tienda es obligatorio'),
});

/**
 * Inferred TypeScript type from the aiChatRequestSchema.
 * Use this type for typed access to validated request body data.
 */
export type AiChatRequestInput = yup.InferType<typeof aiChatRequestSchema>;
