import type { MascotState } from '@/features/ai-assistant/types/ai-assistant.types';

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
 * sessionStorage key for the store chosen in Navi's store selector (see `navi-store-choice.utils.ts`).
 * Shared between AiAssistantPanel and NaviChatCard.
 */
export const NAVI_STORE_STORAGE_KEY = 'navi_active_store';

/**
 * The API route path for the streaming AI chat Route Handler.
 */
export const AI_CHAT_ROUTE = '/api/ai/chat';

/** The server cancels a chat request that has not finished after this long: no answer beats waiting forever. */
export const AI_CHAT_SERVER_TIMEOUT_MS = 90_000;

/** Retries of the model call on a transient failure. The default (2, with backoff) meant minutes of silence. */
export const AI_CHAT_MAX_RETRIES = 1;

/** The panel gives up when no data (not even the response) arrives for this long. */
export const AI_CHAT_STALL_TIMEOUT_MS = 45_000;

/** The text of the error chunk of the stream, by cause: the panel picks its message by it. */
export const AI_CHAT_STREAM_ERRORS = {
  RATE_LIMITED: 'rate limit exceeded',
  TIMEOUT: 'timeout',
  UNAVAILABLE: 'service unavailable',
} as const;

/**
 * localStorage key for persisting the bubble "never show" preference.
 */
export const BUBBLE_STORAGE_KEY = 'lanzatito-bubble-dismissed';

/**
 * Milliseconds to wait after the panel closes before showing the proactive bubble.
 */
export const BUBBLE_DELAY_MS = 45_000;

/**
 * Milliseconds before the proactive bubble auto-dismisses.
 */
export const AUTO_DISMISS_MS = 8_000;

/**
 * Proactive bubble messages shown when the user is idle with the panel closed.
 * Used as the default fallback when no route-specific messages match.
 */
export const BUBBLE_MESSAGES = [
  '¿Tenés alguna duda sobre tu tienda?',
  '¿Querés cargar un producto nuevo? ¡Te ayudo!',
  'Podés consultarme sobre tus ventas y métricas.',
  '¿Configuraste tu sucursal? ¡Puedo guiarte!',
] as const;

/**
 * Route-aware proactive bubble messages.
 * Keys are route segments matched via `pathname.includes(key)`.
 * The first matching key wins; falls back to `BUBBLE_MESSAGES` when no key matches.
 */
export const BUBBLE_MESSAGES_BY_ROUTE: Record<string, string[]> = {
  '/dashboard': [
    '¿Querés revisar el rendimiento de tu tienda?',
    '¿Necesitás ayuda para mejorar tus ventas?',
    '¿Sabías que puedo analizar tus métricas contigo?',
  ],
  '/products': [
    '¿Querés optimizar la descripción de tus productos?',
    '¿Necesitás ayuda para gestionar tu catálogo?',
    '¿Tenés dudas sobre cómo agregar un producto nuevo?',
  ],
  '/orders': [
    '¿Necesitás ayuda con tus productos o sucursales?',
    '¿Querés ver las métricas de tu tienda?',
  ],
};

/**
 * DOM custom event name used to sync panel open/closed state across instances.
 */
export const PANEL_SYNC_EVENT = 'lanzatito:panel';

/**
 * DOM custom event name used to pre-load a question into Navi's input.
 * Detail shape: { question: string }
 * The panel listens for this and sets the textarea value without auto-submitting.
 */
export const NAVI_PRELOAD_EVENT = 'lanzatito:preload';

/**
 * Suggestion chips shown in the empty chat state: keys under `aiAssistant.emptyState.suggestions`.
 */
export const SUGGESTION_CHIP_KEYS = ['sales30', 'createProduct', 'topProducts', 'editProduct'] as const;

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

// ---------------------------------------------------------------------------
// Panel animation
// ---------------------------------------------------------------------------

/**
 * Milliseconds of inactivity (panel closed) before the mascot enters `sleeping`.
 */
export const IDLE_TIMEOUT_MS = 2 * 60 * 1000;

/**
 * Framer Motion variants for the floating AI assistant panel enter/exit.
 */
export const AI_PANEL_VARIANTS = {
  hidden:  { opacity: 0, scale: 0.92, y: 16 },
  visible: { opacity: 1, scale: 1,    y: 0  },
  exit:    { opacity: 0, scale: 0.92, y: 16 },
} as const;

// ---------------------------------------------------------------------------
// Mascot SVG rendering constants
// ---------------------------------------------------------------------------

/** Primary stroke color used across the mascot SVG (rocket body, fins, etc.). */
export const MASCOT_STROKE_COLOR = '#f2673f';

/** Eye fill color per mascot state. */
export const MASCOT_EYE_COLOR: Record<MascotState, string> = {
  thinking:  '#38bdf8',
  searching: '#38bdf8',
  error:     '#ef4444',
  ready:     '#22c55e',
  sleeping:  '#94a3b8',
};

/** Dark pupil/iris inner color per mascot state. */
export const MASCOT_EYE_DARK_COLOR: Record<MascotState, string> = {
  thinking:  '#0c4a6e',
  searching: '#0c4a6e',
  error:     '#7f1d1d',
  ready:     '#14532d',
  sleeping:  '#475569',
};

export const MASCOT_PUPIL_CX: Record<MascotState, number> = { thinking: 50, searching: 54, error: 50, ready: 50, sleeping: 50 };
export const MASCOT_PUPIL_CY: Record<MascotState, number> = { thinking: 59, searching: 61, error: 63, ready: 62, sleeping: 62 };
export const MASCOT_PUPIL_R:  Record<MascotState, number> = { thinking: 4.5, searching: 4.5, error: 3.2, ready: 5,   sleeping: 4   };
export const MASCOT_DARK_R:   Record<MascotState, number> = { thinking: 1.8, searching: 1.8, error: 1.3, ready: 2,   sleeping: 1.5 };

/** Framer Motion transition for eye color/position animations. */
export const MASCOT_EYE_TRANSITION = { duration: 0.35, ease: 'easeOut' } as const;

/** Brow color per mascot state. */
export const MASCOT_BROW_COLOR: Record<MascotState, string> = {
  thinking:  '#38bdf8',
  searching: '#38bdf8',
  error:     '#ef4444',
  ready:     '#22c55e',
  sleeping:  '#94a3b8',
};

/** Framer Motion transition for expression (brow + mouth) fade in/out. */
export const MASCOT_EXPRESSION_FADE = { duration: 0.2, ease: 'easeOut' } as const;

/** Framer Motion transition for overlay enter/exit. */
export const MASCOT_OVERLAY_TRANSITION = { duration: 0.3, ease: 'easeOut' } as const;

/** Overlay initial / exit state (hidden below). */
export const MASCOT_OVERLAY_HIDDEN = { opacity: 0, y: 8 } as const;

/** Overlay visible state. */
export const MASCOT_OVERLAY_VISIBLE = { opacity: 1, y: 0 } as const;

/** Maximum character length for conversation preview text in the history list. */
export const CONVERSATION_PREVIEW_MAX_LENGTH = 80;

/** Locale used for date formatting in the conversation history list. */
export const CONVERSATION_LIST_LOCALE = 'es-AR';

/** Intl.DateTimeFormat options for conversation history row dates. */
export const CONVERSATION_DATE_FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
} as const;

/**
 * Maximum number of products shown in an unfiltered `list_products` tool result.
 * When the store has more active products than this cap, only the first
 * LIST_PRODUCTS_UNFILTERED_CAP items are returned and a "...y X más" line is
 * appended. Filtered calls (name_filter set) always return all matches.
 * Keeps tool output size predictable and reduces context window consumption.
 */
export const LIST_PRODUCTS_UNFILTERED_CAP = 20;

/**
 * Number of total conversation messages above which a one-time context summary
 * is generated to keep older history accessible within the context window.
 * When totalCount exceeds this threshold and contextSummary is null, the route
 * handler calls summarizeConversationService and persists the result so the model
 * can reference prior exchanges that have scrolled out of the context window.
 */
export const SUMMARIZE_THRESHOLD = 40;
