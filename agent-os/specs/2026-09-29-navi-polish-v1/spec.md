# Specification: Navi Polish v1

## Goal

Fix the hardcoded `conversationFull` bug and surface real soft-cap/error states, add a conversation history view, improve message rendering, polish the empty state and searching animation, and add pathname-aware proactive bubble messages.

## User Stories

- As a store owner, I want to see my past Navi conversations so I can review advice I received and resume active threads.
- As a store owner, I want clear inline error messages when my quota is exceeded or the AI fails so I understand what happened without silent failures.
- As a store owner, I want the assistant's messages to render links and code blocks properly so I can follow URLs and read formatted code.

## Specific Requirements

**A1 — Fix conversationFull hardcoded flag**
- The `conversationFull` constant in `ai-assistant-panel.tsx` is currently hardcoded `false`; replace it with real state derived from the streaming response
- The route already returns `{ code: 'CONVERSATION_FULL' }` as a non-2xx JSON response when the soft cap is reached; the hook's `!response.ok` branch in `use-navi-chat.ts` must detect `code === 'CONVERSATION_FULL'` and set a new `isConversationFull` state flag to `true`
- Expose `isConversationFull` from `useNaviChat` return type; add it to `UseNaviChatResult` in `ai-assistant.types.ts`
- `AiAssistantPanel` and `NaviChatCard` read `isConversationFull` from the hook and pass it to `renderPanelContent()` / the card's view logic to show `ConversationFullView`
- `startNewConversation` must reset `isConversationFull` to `false` so the user can re-enter the chat immediately after starting fresh
- `NaviChatCard` also needs to pass `isConversationFull` into its conditional rendering branch to replace `ChatThreadView` with `ConversationFullView`

**A2 — Improve error state UX**
- Quota-exceeded error: when the `!response.ok` branch detects `code === 'QUOTA_EXCEEDED'` (HTTP 429), set `mascotState` to `'error'` and insert an inline assistant message with the translated text from `t('quotaExceeded')` rather than a generic fallback; do not silently drop the message
- Add `const t = useTranslations('aiAssistant')` at the top of `useNaviChat`; this is valid since the hook is `'use client'` and `next-intl` hooks are callable inside client hooks
- Also replace the hardcoded Spanish quota string in the client-side `!quotaStatus.allowed` block (before the fetch) with `t('quotaExceeded')` for consistent i18n
- Network/tool failure: when the outer `catch` fires (non-AbortError), use a distinct inline message (`t('networkError')`) and ensure the placeholder assistant bubble is filled rather than left blank
- The inline error messages must appear as normal assistant chat bubbles (left-aligned, `bg-muted`), not as toast notifications or alerts — no new UI primitives needed
- Add the missing i18n keys `quotaExceeded` and `networkError` to `messages/es.json` and `messages/en.json` under the `aiAssistant` namespace
- The error bubble should never be empty; if the AI stream produced no text and an error chunk arrives, the error message must fill the placeholder rather than appending a second bubble

**B — Conversation history view**
- Add a new data function `list-conversations-for-store.data.ts` in `features/ai-assistant/data/` that queries `AiConversation` rows by `storeId`, ordered `createdAt DESC`, with a configurable `limit` (default 20); also fetches the first message of each conversation via a single `AiMessage` query per batch using Prisma `findFirst` with `orderBy createdAt ASC`
- Add a new server action `list-conversations.action.ts` in `features/ai-assistant/actions/` using `actionWrapper`; accepts `storeId`
- Add a `ConversationListItem` type and `ConversationListViewProps` / `ConversationListItemProps` to `ai-assistant.types.ts`; `ConversationListItem` includes `id`, `closedAt`, `createdAt`, and `preview` (first message text truncated at 80 chars)
- Create `ConversationListView` component in `features/ai-assistant/components/ai-assistant-panel/panel-views/`; renders a scrollable list of past conversations using `BaseSurface`-styled rows; each row shows: date label (formatted with `Intl.DateTimeFormat`), truncated preview text, and a "Activa" / "Cerrada" badge; clicking a row calls `onSelectConversation(id)`
- Create `ConversationReadView` component in the same folder; shown when a closed conversation is selected — loads messages via the existing `loadConversationHistoryAction({ conversationId })` (NOT `getConversationMessagesData` directly, which is server-only and cannot be called from a client component); map `AiMessage[]` to `ChatMessage[]` before passing to `ChatMessageList` — convert `role: 'USER'` → `'user'` and `role: 'ASSISTANT'` → `'assistant'`; renders them read-only using the existing `ChatMessageList` (no `ChatInput`); shows a "← Volver" `Button` at the top
- Add a "Historial" `Button` (variant `ghost`, size `sm`) with the `History` Lucide icon to `PanelHeaderContent` in `ai-assistant-panel.tsx` and to the card header in `navi-chat-card.tsx`; clicking it sets a new `view` state to `'history'`; `PanelHeaderContentProps` in `ai-assistant.types.ts` must gain an `onHistory?: () => void` prop; `AiAssistantPanel` passes `() => setView('history')` to it
- `useNaviChat` does not need modification for history; history loading is done via the server action directly in `ConversationListView` and `ConversationReadView` using `useEffect` + `useState`
- Add `view` state (`'chat' | 'history' | 'conversation'`) to `AiAssistantPanel` and `NaviChatCard`; the "← Volver" button sets `view` back to `'chat'`; resuming an open (non-closed) conversation from the list sets `view` to `'chat'` (the active thread is already loaded by `useNaviChat`)
- Guard checks (`quotaExhausted`, `isConversationFull`) take precedence over `view`; only render `ConversationListView` or `ConversationReadView` when neither guard is active
- `ConversationListView` must handle edge cases: show a spinner while loading, show a centered message `"Todavía no tenés conversaciones anteriores."` with `NaviMascot` in `state='ready'` when the list is empty, and show an inline error message if the action returns `hasError: true`
- Use `Promise.all(conversations.map(c => prisma.aiMessage.findFirst(...)))` to fetch first messages in parallel — acceptable for ≤20 conversations; no complex batching needed
- No DB migration required; all required fields exist on `AiConversation` and `AiMessage`

**C1 — Link and code block rendering in assistant messages**
- `ChatMessageList` already uses `react-markdown` with `remarkGfm`; the existing `code` component handler already wraps block code in `<pre><code>` with monospace styling
- Add a markdown `a` component override (currently absent) to the `ReactMarkdown` `components` prop in `chat-message-list.tsx` that renders `<a>` tags with `target="_blank" rel="noopener noreferrer"` and `className="underline text-primary hover:opacity-80"` so links are styled and safe
- No new dependencies required; `react-markdown` and `remark-gfm` are already installed

**C2 — Improved empty state**
- The empty state in `ChatMessageList` already shows suggestion chips and a welcome line; improve it by adding the `NaviMascot` component (state `'ready'`, size `72`) above the welcome text
- Replace the current plain text `"¿En qué te puedo ayudar hoy?"` with a two-line layout: a bold line `"¡Hola! Soy Navi"` and a subtitle line using the same text; keep the existing suggestion chips below
- The mascot import is already present in `navi-chat-card.tsx` — import it the same way in `chat-message-list.tsx`

**C3 — Smooth searching animation**
- `NaviExpression` currently uses `setInterval` at 1500ms to swap `searchingVariant` between `'circle'` and `'smirk'`
- Replace the hard interval swap with two overlapping elements (`motion.circle` for `:O` and `motion.line` for smirk); animate their `opacity` using staggered `animate={{ opacity: [1, 0] }}` with `repeat: Infinity, repeatType: 'reverse'` — this is the correct primary approach for differing SVG element types; do NOT re-introduce `setInterval`
- Alternatively, if both mouth shapes are converted to `<motion.path d={...}>`, true `d`-attribute morphing is possible — but this requires providing both path strings and is optional; the opacity approach is sufficient
- Remove `useInterval` / `setInterval`
- Remove the `useEffect` + `useState` for `searchingVariant` from `NaviExpression`; the animation is now purely CSS/Framer Motion declarative

**D — Pathname-aware proactive bubble**
- `useNaviBubble` in `use-navi-bubble.ts` currently picks a random message from `BUBBLE_MESSAGES`; extend it to accept an optional `pathname: string` parameter
- Add `BUBBLE_MESSAGES_BY_ROUTE` to `ai-assistant.constants.ts`: a record mapping route patterns to message arrays: `/dashboard` → general tips, `/products` (partial match) → product tips, `/orders` (partial match) → orders tips; fall back to `BUBBLE_MESSAGES` when no pattern matches
- `AiAssistantPanel` already has `usePathname()`; pass the pathname to `useNaviBubble`
- The hook selects the message array based on `pathname` using simple `includes()` checks on the known route segments; no regex needed
- `UseNaviBubbleResult` interface stays the same; only the internal message selection logic changes; no new types needed

## Visual Design

No visual mockups provided for this spec.

## Existing Code to Leverage

**`features/ai-assistant/hooks/use-navi-chat.ts` — `sendMessage` error handling**
- The `!response.ok` branch already parses JSON and sets an inline error message; extend this branch to detect `errorData.code === 'CONVERSATION_FULL'` and set `isConversationFull = true` rather than inserting an error message
- The outer `catch` block already inserts `'No se pudo conectar con el servidor...'`; replace that hardcoded string with the i18n key lookup

**`features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-full-view.tsx`**
- Already implemented with `NaviMascot`, description text, and a `Button` to start a new conversation; re-use it directly in `NaviChatCard` (currently only used in `AiAssistantPanel`)

**`features/ai-assistant/actions/load-conversation-history.action.ts`**
- Already exists; wraps `getConversationMessagesData` with `actionWrapper`; accepts `{ conversationId }`; returns `{ messages: AiMessage[] }`; use this (not the data fn directly) inside `ConversationReadView` since the view is a client component

**`features/ai-assistant/components/ai-assistant-panel/chat-message-list.tsx` — suggestion chips + empty state**
- The empty state structure with chips already exists; do not rewrite the chip logic; only add the `NaviMascot` import and mascot render above the welcome text

**`features/ai-assistant/components/lanzatito-mascot/navi-expression.tsx` — Framer Motion already imported**
- `AnimatePresence` and `motion` are already imported; extend the `searching` mouth branch to use `motion.circle` / `motion.line` with declarative `animate` props instead of the `setInterval`

## Out of Scope

- No new DB migrations or schema changes
- No pagination for the conversation history list (first 20 conversations only)
- No editing or deleting past conversations from the history view
- No full markdown-to-HTML rendering beyond what `react-markdown` + `remarkGfm` already provides
- No WhatsApp or push notification integrations
- No new billing plan gating for history access — all plans see history
- No analytics or tracking of which suggestion chips are clicked
- No server-side search or filtering of past conversations
- No changes to the streaming route handler (`app/api/ai/chat/route.ts`)
- No changes to the `QuotaExhaustedView` component (already correctly shown when `quotaExhausted` is true)
