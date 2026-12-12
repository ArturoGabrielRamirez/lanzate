/**
 * AI Assistant Feature Types
 *
 * Centralized type definitions for the Lanzatito AI assistant feature.
 * All types are exported from this file and re-exported from the types index.
 */

import type { SidebarAccessContext, StoreEmployeePermissions } from '@/features/employees/types/employee.types';

import type { AccountType, AiMessage, AiMessageRole } from '@prisma/client';

export type { SidebarAccessContext as NaviAccessContext, StoreEmployeePermissions };

/**
 * The four animated states of the Lanzatito mascot.
 * - pensando: Thinking / waiting for AI response
 * - buscando: Searching / executing a tool call
 * - error: An error occurred
 * - listo: Response is complete
 */
export type MascotState = 'thinking' | 'searching' | 'error' | 'ready' | 'sleeping';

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
 * Props for the static NaviBody SVG component.
 * flameColor defaults to the standard orange; set to red for the error state.
 */
export interface NaviBodyProps {
  state: MascotState;
}

/**
 * Props for the top-level NaviMascot composed component.
 * size controls the rendered pixel dimensions (width and height).
 */
export interface NaviMascotProps {
  state: MascotState;
  size?: number;
}

// ---------------------------------------------------------------------------
// Streaming protocol chunk types (UIMessageStream from AI SDK v6)
// ---------------------------------------------------------------------------

export interface TextDeltaChunk {
  type: 'text-delta';
  id: string;
  delta: string;
}

export interface ToolInputChunk {
  type: 'tool-input-available';
  [key: string]: unknown;
}

export interface ToolOutputChunk {
  type: 'tool-output-available';
  toolCallId: string;
  output: unknown;
}

export interface FinishChunk {
  type: 'finish';
  [key: string]: unknown;
}

export interface ErrorChunk {
  type: 'error';
  errorText: string;
}

export type UIMessageChunk =
  | TextDeltaChunk
  | ToolInputChunk
  | ToolOutputChunk
  | FinishChunk
  | ErrorChunk
  | { type: string; [key: string]: unknown };

// ---------------------------------------------------------------------------
// Hook Params & Returns (extended)
// ---------------------------------------------------------------------------

export interface UseNaviChatParams {
  storeId: string | null;
  userId: string;
  planType: string;
}

export interface UseNaviChatResult {
  messages: ChatMessage[];
  mascotState: MascotState;
  isLoading: boolean;
  quotaStatus: QuotaStatus | null;
  sendMessage: (text: string) => void;
  startNewConversation: () => void;
  /** True when the active conversation has reached the 100-message soft cap. */
  isConversationFull: boolean;
  /** Re-reads messages from sessionStorage — call when the panel becomes visible after being hidden. */
  syncFromStorage: () => void;
}

export interface NaviBodyMotionProps {
  state: MascotState;
}

export interface NaviExpressionProps {
  state: MascotState;
}

export type SearchingMouth = 'circle' | 'smirk';

export interface NaviEyeProps {
  state: MascotState;
}

export interface NaviOverlaysProps {
  state: MascotState;
}

// ---------------------------------------------------------------------------
// AI Write Tool Types
// ---------------------------------------------------------------------------

/**
 * Minimal product data returned by the AI write tools (create_product /
 * edit_product) and embedded in the `artifact` field of an assistant message.
 * Kept flat so the ProductCardArtifact component can render without additional
 * database fetches.
 *
 * Note: `category` maps to Product.brand in the database (same convention used
 * by listProductsForAiData).
 */
export interface AiProductData {
  id: string;
  name: string;
  price: number;
  stock: number;
  category?: string;
}

// ---------------------------------------------------------------------------
// Chat Panel Component Types
// ---------------------------------------------------------------------------

/**
 * A single chat message displayed in the panel.
 * artifact is set when an AI write tool returns a product_card marker —
 * the ChatMessageList renders a ProductCardArtifact below the text bubble.
 */
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  artifact?: {
    type: 'product_card';
    product: AiProductData;
  };
}

/**
 * Props for the ChatMessageList component.
 * Renders a scrollable list of user and assistant messages.
 */
export interface ChatMessageListProps {
  messages: ChatMessage[];
  isLoading: boolean;
  onSend?: (text: string) => void;
  storeSubdomain?: string;
}

/**
 * Props for the ChatInput component.
 * Enter submits; Shift+Enter inserts a newline.
 */
export interface ChatInputProps {
  onSubmit: (text: string) => void;
  disabled?: boolean;
}

/**
 * Props for the QuotaCounter display component.
 * Hidden when quotaStatus is null or the plan has no limit.
 */
export interface QuotaCounterProps {
  quotaStatus: QuotaStatus | null;
}

/**
 * Props for the AiAssistantPanel component.
 * initialStoreId is the owner's first store used as the pre-selected default;
 * null when the user has no stores yet. The panel manages its own active store
 * via the store selector + localStorage.
 */
export interface AiAssistantPanelProps {
  initialStoreId: string | null;
  userId: string;
  planType: string;
}

/**
 * A store option shown in Navi's store selector.
 */
export interface NaviStoreOption {
  id: string;
  name: string;
  subdomain: string;
  role: 'OWNER' | 'EMPLOYEE';
}

/**
 * The access context result returned by getNaviStoreAccessData.
 * null means the user has no valid relationship with the store.
 */
export type NaviAccessContextResult =
  | { isOwner: true; permissions: null; storeName: string }
  | { isOwner: false; permissions: StoreEmployeePermissions; storeName: string };

/**
 * Props for the ConversationFullView component.
 */
export interface ConversationFullViewProps {
  onStartNew: () => void;
}

/**
 * Params for the getQuotaStatusAction server action.
 */
export interface GetQuotaStatusParams {
  userId: string;
  planType: string;
}

// ---------------------------------------------------------------------------
// Action Params & Results
// ---------------------------------------------------------------------------

export interface LoadConversationHistoryParams {
  conversationId: string;
}

export interface LoadConversationHistoryResult {
  messages: AiMessage[];
  totalCount: number;
  isAtSoftCap: boolean;
}

export interface ResetConversationParams {
  storeId: string;
}

// ---------------------------------------------------------------------------
// Service Params
// ---------------------------------------------------------------------------

export interface CheckQuotaParams {
  userId: string;
  planType: string;
}

export interface TrackTokenUsageParams {
  userId: string;
  tokensUsed: number;
}

// ---------------------------------------------------------------------------
// Data Layer Params & Results
// ---------------------------------------------------------------------------

export interface GetConversationMessagesOptions {
  limit?: number;
  softCapLimit?: number;
}

export interface GetConversationMessagesResult {
  messages: AiMessage[];
  totalCount: number;
  isAtSoftCap: boolean;
}

export interface AppendMessageInput {
  conversationId: string;
  role: AiMessageRole;
  content: string;
  imageUrls?: string[];
}

export interface AiTopProduct {
  productId: string;
  name: string;
  unitsSold: number;
}

export interface AiStoreStats {
  revenueLast30Days: number;
  orderCountLast30Days: number;
  topProducts: AiTopProduct[];
  revenueChangePercent: number | null;
}

export interface AiProductItem {
  id: string;
  name: string;
  price: number | null;
  stock: number;
  category: string | null;
}

export interface AiBranchItem {
  id: string;
  name: string;
  address: string | null;
  isMain: boolean;
}

export interface CreateProductFromAiInput {
  storeId: string;
  name: string;
  price: number;
  stock: number;
  category?: string;
  description?: string;
  /** Branch that receives the stock; absent = the main one (or the oldest open one). */
  branchId?: string;
}

export interface UpdateProductFromAiInput {
  storeId: string;
  productId: string;
  name?: string;
  price?: number;
  stock?: number;
  category?: string;
  description?: string;
}

// ---------------------------------------------------------------------------
// Hook Return Types
// ---------------------------------------------------------------------------

export interface UseNaviBubbleResult {
  isVisible: boolean;
  message: string;
  neverShow: boolean;
  dismiss: () => void;
  dismissForever: () => void;
  restoreMessages: () => void;
}

export interface UseNaviPanelResult {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
}

// ---------------------------------------------------------------------------
// Additional Component Props
// ---------------------------------------------------------------------------

export interface NaviBubbleProps {
  isVisible: boolean;
  message: string;
  onDismiss: () => void;
  onDismissForever: () => void;
}

export interface ChatThreadViewProps {
  messages: ChatMessage[];
  isLoading: boolean;
  quotaStatus: QuotaStatus | null;
  onSend: (text: string) => void;
  storeSubdomain?: string;
  bubbleDismissedForever?: boolean;
  onRestoreBubble?: () => void;
}

export interface PanelHeaderContentProps {
  mascotState: MascotState;
  title: string;
  hasMessages?: boolean;
  onNewConversation?: () => void;
  /** Called when the user clicks the Historial button to navigate to the history view. */
  onHistory?: () => void;
}

export interface NaviMismatchBannerProps {
  activeStoreName: string | undefined;
  mismatchStoreName: string;
  onSwitch: () => void;
  onDismiss: () => void;
}

export interface NaviStoreSelectorProps {
  stores: NaviStoreOption[];
  activeStore: NaviStoreOption | undefined;
  activeStoreId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (storeId: string) => void;
}

export interface NaviStorePickerProps {
  stores: NaviStoreOption[];
  onSelect: (storeId: string) => void;
}

export interface UseNaviMismatchParams {
  pathname: string;
  stores: NaviStoreOption[];
  activeStoreId: string | null;
  messagesRef: React.MutableRefObject<unknown[]>;
  handleStoreChange: (storeId: string) => void;
}

export interface ProductCardArtifactProps {
  product: AiProductData;
  storeSubdomain?: string;
}

export interface NaviChatCardProps {
  index: number;
  storeId: string | null;
  storeSubdomain?: string;
  userId: string;
  planType: AccountType;
  animationDelay?: number;
  className?: string;
}

// ---------------------------------------------------------------------------
// Service Params (extended)
// ---------------------------------------------------------------------------

export interface BuildSystemPromptParams {
  storeName: string;
  storeId: string;
  locale: 'es' | 'en';
  accessContext: SidebarAccessContext;
}

// ---------------------------------------------------------------------------
// Conversation History Types
// ---------------------------------------------------------------------------

/**
 * A single item in the conversation history list.
 * preview is the first message content truncated to 80 chars.
 * closedAt is null when the conversation is still active.
 */
export interface ConversationListItem {
  id: string;
  closedAt: Date | null;
  createdAt: Date;
  preview: string;
}

/**
 * Props for the ConversationListView component.
 * Shows a scrollable list of past conversations for the given store.
 */
export interface ConversationListViewProps {
  storeId: string;
  onSelectConversation: (id: string) => void;
  onBack: () => void;
}

/**
 * Props for a single ConversationListItemRow sub-component.
 */
export interface ConversationListItemProps {
  item: ConversationListItem;
  onSelect: (id: string) => void;
}

/**
 * Props for the ConversationReadView component.
 * Renders a past conversation read-only with a back button.
 */
export interface ConversationReadViewProps {
  conversationId: string;
  onBack: () => void;
}

export interface ListConversationsParams {
  storeId: string;
}

export interface ListConversationsResult {
  conversations: ConversationListItem[];
}

export type PanelView = 'chat' | 'history' | 'conversation';

export interface ListConversationsForStoreParams {
  storeId: string;
  userId: string;
  limit?: number;
}

// ---------------------------------------------------------------------------
// Summarization Types
// ---------------------------------------------------------------------------

/**
 * Parameters for updating the contextSummary field on an AiConversation record.
 */
export interface UpdateConversationSummaryParams {
  conversationId: string;
  summary: string;
}

/**
 * Parameters for the summarize-conversation service.
 * messages is the slice of conversation history to summarize.
 */
export interface SummarizeConversationParams {
  messages: AiMessage[];
}
