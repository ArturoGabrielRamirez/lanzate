/**
 * AI Assistant Feature Constants
 *
 * Centralized configuration values for the Lanzatito AI assistant.
 * Import from the constants index rather than directly from this file.
 */

/**
 * Monthly message quota limits per billing plan.
 * FREE: 20 messages/month
 * PRO: 100 messages/month
 * ENTERPRISE: 1000 messages/month (high cap to prevent abuse, not truly unlimited)
 */
export const QUOTA_LIMITS: Record<string, number> = {
  FREE: 20,
  PRO: 100,
  ENTERPRISE: 1000,
};

/**
 * Number of most-recent messages included in the AI model's context window.
 * Applied uniformly across all plans — this is Lanzate's operational cost,
 * not a plan differentiator.
 */
export const CONTEXT_WINDOW_SIZE = 15;

/**
 * Maximum number of messages allowed in a single conversation.
 * When reached, the user must start a new conversation.
 * Prevents unbounded growth in never-closed conversations.
 */
export const CONVERSATION_SOFT_CAP = 100;

/**
 * Number of days of inactivity after which a closed conversation
 * becomes eligible for FIFO eviction, per billing plan.
 */
export const RETENTION_DAYS: Record<string, number> = {
  FREE: 7,
  PRO: 30,
  ENTERPRISE: 90,
};

/**
 * The next-intl namespace key used for all AI assistant i18n strings.
 * All message keys live under this namespace in messages/es.json and messages/en.json.
 */
export const AI_NAMESPACE_KEY = 'aiAssistant';

/**
 * localStorage key for persisting the AI assistant panel open/closed state.
 * Read on mount via useLayoutEffect to avoid flicker on initial render.
 */
export const PANEL_LOCALSTORAGE_KEY = 'lanzatito_panel_open';

/**
 * The API route path for the streaming AI chat Route Handler.
 */
export const AI_CHAT_ROUTE = '/api/ai/chat';

/**
 * Display name of the AI assistant mascot.
 * Change this one constant to rename the mascot everywhere in TypeScript/TSX.
 * Note: also update the `aiAssistant.title` key in messages/es.json and messages/en.json.
 */
export const MASCOT_NAME = 'Navi';

/**
 * The name we almost kept. 🥚
 * Lives on as an easter egg — shhh.
 */
export const MASCOT_NAME_ORIGINAL = 'Lanzatito';
