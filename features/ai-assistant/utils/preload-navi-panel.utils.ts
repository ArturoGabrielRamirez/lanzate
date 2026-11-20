/**
 * On-demand loaders for the views of the Navi chat panel.
 *
 * The panel is mounted by the private shell on every private page, but its views (chat thread with
 * the Markdown renderer, history, read-only conversation, quota/full notices) only render while the
 * panel is open. They are loaded with `next/dynamic` from these same functions; calling
 * `preloadNaviPanel()` when the pointer, focus or a finger reaches a Navi trigger warms the module
 * cache so the panel opens without a wait. Each call after the first resolves from the cache.
 */

export const loadChatThreadView = () =>
  import("@/features/ai-assistant/components/ai-assistant-panel/panel-views/chat-thread-view");

export const loadConversationListView = () =>
  import("@/features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-list-view");

export const loadConversationReadView = () =>
  import("@/features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-read-view");

export const loadConversationFullView = () =>
  import("@/features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-full-view");

export const loadQuotaExhaustedView = () =>
  import("@/features/ai-assistant/components/ai-assistant-panel/panel-views/quota-exhausted-view");

/** The chat thread is what the panel shows when it opens. */
export function preloadNaviPanel(): void {
  void loadChatThreadView();
}
