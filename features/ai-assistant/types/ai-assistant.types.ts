/**
 * AI Assistant Feature Types
 *
 * Centralized type definitions for the Lanzatito AI assistant feature.
 * All types are exported from this file and re-exported from the types index.
 */

/**
 * The four animated states of the Lanzatito mascot.
 * - pensando: Thinking / waiting for AI response
 * - buscando: Searching / executing a tool call
 * - error: An error occurred
 * - listo: Response is complete
 */
export type MascotState = 'pensando' | 'buscando' | 'error' | 'listo';

/**
 * The request body for the streaming AI chat Route Handler.
 * conversationId is optional — omitting it starts a new conversation.
 */
export interface AiChatRequest {
  conversationId?: string;
  message: string;
  storeId: string;
}

/**
 * Structured error response returned by the AI chat Route Handler
 * when a non-streaming error condition is detected (quota exceeded,
 * conversation full, unauthorized access, or internal server error).
 */
export interface AiChatErrorResponse {
  code:
    | 'QUOTA_EXCEEDED'
    | 'CONVERSATION_FULL'
    | 'UNAUTHORIZED'
    | 'INTERNAL_ERROR';
  message: string;
}

/**
 * The result of a quota check for the current user and billing period.
 * allowed: true if the user may still send messages this period.
 */
export interface QuotaStatus {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
}

/**
 * Metadata about the active conversation returned alongside messages.
 * isAtSoftCap: true when the conversation has reached the 100-message limit.
 */
export interface ConversationContext {
  conversationId: string;
  messageCount: number;
  isAtSoftCap: boolean;
}

/**
 * Props for the static LanzatitoBody SVG component.
 * flameColor defaults to the standard orange; set to red for the error state.
 */
export interface LanzatitoBodyProps {
  flameColor?: string;
}

/**
 * Props for the top-level LanzatitoMascot composed component.
 * size controls the rendered pixel dimensions (width and height).
 */
export interface LanzatitoMascotProps {
  state: MascotState;
  size?: number;
}
