# Task Breakdown: Navi Polish v1

## Overview
Total Tasks: 4 implementation groups + 1 test review group
Implementation order: A (bug fixes) → B (history) → C (UX/UI polish) → D (proactive bubble) → Testing

---

## Task List

### Area A — Bug Fixes

#### Task Group 1: Fix conversationFull flag and error state UX (A1 + A2)
**Dependencies:** None

- [ ] 1.0 Complete bug fix layer
  - [ ] 1.1 Write 2–4 focused tests for hook error handling
    - Test that `isConversationFull` becomes `true` when the response body has `code === 'CONVERSATION_FULL'`
    - Test that `startNewConversation` resets `isConversationFull` to `false`
    - Test that a `QUOTA_EXCEEDED` (429) response inserts an inline assistant message using the i18n key (not a hardcoded string)
    - Test that the outer `catch` block (network failure) inserts a non-empty inline message from the i18n key
    - File: `__tests__/features/ai-assistant/use-navi-chat.test.ts`
  - [x] 1.2 Add `isConversationFull` to types
    - Open `features/ai-assistant/types/ai-assistant.types.ts`
    - Add `isConversationFull: boolean` to `UseNaviChatResult`
  - [x] 1.3 Fix `isConversationFull` state in `use-navi-chat.ts`
    - Add `const [isConversationFull, setIsConversationFull] = useState(false)` inside `useNaviChat`
    - In the `!response.ok` branch: detect `errorData.code === 'CONVERSATION_FULL'` → call `setIsConversationFull(true)` instead of inserting an error message
    - In `startNewConversation`: call `setIsConversationFull(false)` to reset on new conversation
    - Expose `isConversationFull` in the hook return value
  - [x] 1.4 Add i18n + improve error messages in `use-navi-chat.ts`
    - Add `const t = useTranslations('aiAssistant')` at the top of the hook
    - In the `!response.ok` branch: detect `errorData.code === 'QUOTA_EXCEEDED'` → set `mascotState` to `'error'` and insert inline assistant bubble using `t('quotaExceeded')`; fill the placeholder bubble rather than appending a second one
    - Replace the hardcoded Spanish quota string in the client-side `!quotaStatus.allowed` pre-fetch block with `t('quotaExceeded')`
    - In the outer `catch` block (non-AbortError): replace the hardcoded fallback string with `t('networkError')`; ensure the placeholder bubble is filled rather than left blank
    - Inline error messages must be left-aligned `bg-muted` chat bubbles — no toasts or alerts
  - [x] 1.5 Add missing i18n keys
    - Add `"quotaExceeded"` and `"networkError"` keys under the `aiAssistant` namespace in `messages/es.json`
    - Add the same keys in `messages/en.json`
    - Spanish values: `quotaExceeded` → current quota exceeded text; `networkError` → current network error text
  - [x] 1.6 Wire `isConversationFull` into panel and card rendering
    - In `ai-assistant-panel.tsx`: read `isConversationFull` from `useNaviChat`; pass it to `renderPanelContent()` and ensure `ConversationFullView` is shown when it is `true`
    - In `navi-chat-card.tsx`: read `isConversationFull` from `useNaviChat`; add it to the conditional rendering branch to replace `ChatThreadView` with `ConversationFullView` (reuse the already-implemented `ConversationFullView` from `panel-views/`)
    - Update `PanelHeaderContentProps` in `ai-assistant.types.ts` if `isConversationFull` needs to be threaded through
  - [ ] 1.7 Verify bug fix tests pass
    - Run ONLY the 2–4 tests written in 1.1
    - Do NOT run the full test suite

**Acceptance Criteria:**
- The 2–4 tests written in 1.1 pass
- `isConversationFull` is driven by real API response data, never hardcoded
- `startNewConversation` resets the flag correctly
- Quota and network error messages use i18n keys and appear as inline assistant bubbles
- `ConversationFullView` renders in both the panel and the chat card when the flag is `true`

---

### Area B — Conversation History

#### Task Group 2: Data, Actions, Types, and History Views
**Dependencies:** Task Group 1

- [ ] 2.0 Complete history layer
  - [ ] 2.1 Write 3–5 focused tests for history data and views
    - Test that `listConversationsForStore` returns rows ordered by `createdAt DESC` with a `preview` truncated at 80 chars
    - Test that `listConversationsAction` returns `hasError: true` when the data layer throws
    - Test that `ConversationListView` shows a spinner while loading, shows the empty-state message when the list is empty, and renders rows when data is present
    - Test that `ConversationReadView` maps `role: 'USER'` → `'user'` and `role: 'ASSISTANT'` → `'assistant'` before passing to `ChatMessageList`
    - Files: `__tests__/features/ai-assistant/list-conversations.test.ts`, `__tests__/features/ai-assistant/conversation-list-view.test.tsx`
  - [ ] 2.2 Add new types to `ai-assistant.types.ts`
    - Add `ConversationListItem` interface: `id`, `closedAt: Date | null`, `createdAt: Date`, `preview: string`
    - Add `ConversationListViewProps`: `storeId: string`, `onSelectConversation: (id: string) => void`, `onBack: () => void`
    - Add `ConversationListItemProps`: `item: ConversationListItem`, `onSelect: (id: string) => void`
    - Add `onHistory?: () => void` to `PanelHeaderContentProps`
  - [ ] 2.3 Create `list-conversations-for-store.data.ts`
    - Path: `features/ai-assistant/data/list-conversations-for-store.data.ts`
    - Accepts `{ storeId: string, limit?: number }` (default `limit = 20`)
    - Queries `AiConversation` by `storeId` ordered `createdAt DESC` with `take: limit`
    - Fetches first message for each conversation via `Promise.all(conversations.map(c => prisma.aiMessage.findFirst({ where: { conversationId: c.id }, orderBy: { createdAt: 'asc' } })))`
    - Builds `ConversationListItem[]` with `preview` truncated to 80 chars from the first message's `content`; `preview` is `''` if no message exists
    - Export the function following `kebab-case` with `.data.ts` suffix
    - Export it from `features/ai-assistant/data/index.ts`
  - [ ] 2.4 Create `list-conversations.action.ts`
    - Path: `features/ai-assistant/actions/list-conversations.action.ts`
    - Use `actionWrapper`; accepts `{ storeId: string }`
    - Calls `listConversationsForStore({ storeId })`
    - Returns `{ conversations: ConversationListItem[] }` on success
    - Export it from `features/ai-assistant/actions/index.ts`
  - [ ] 2.5 Create `ConversationListView` component
    - Path: `features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-list-view.tsx`
    - Client component (`'use client'`)
    - Uses `useEffect` + `useState` to call `listConversationsAction` on mount
    - Loading state: renders a centered `<Spinner />` (reuse existing global spinner or Tailwind animate-spin)
    - Empty state: renders `NaviMascot` (`state='ready'`) with centered text `"Todavía no tenés conversaciones anteriores."`
    - Error state: renders an inline error message if `hasError: true`
    - List state: scrollable list of `ConversationListItemRow` sub-components; each row shows date via `Intl.DateTimeFormat`, truncated preview, and an `"Activa"` / `"Cerrada"` badge based on `closedAt`; clicking calls `onSelectConversation(id)`
    - Row styling follows `BaseSurface` or equivalent card pattern used elsewhere in the feature
    - Export from `features/ai-assistant/components/ai-assistant-panel/panel-views/index.ts`
  - [ ] 2.6 Create `ConversationReadView` component
    - Path: `features/ai-assistant/components/ai-assistant-panel/panel-views/conversation-read-view.tsx`
    - Client component (`'use client'`)
    - Props: `conversationId: string`, `onBack: () => void`
    - Uses `useEffect` + `useState` to call `loadConversationHistoryAction({ conversationId })` (the existing action, NOT the data fn directly)
    - Maps `AiMessage[]` to `ChatMessage[]`: `role: 'USER'` → `'user'`, `role: 'ASSISTANT'` → `'assistant'`; maps `content` directly
    - Renders messages read-only using the existing `ChatMessageList` component; no `ChatInput`
    - Shows a `Button` variant `ghost` with a left-arrow icon (`ArrowLeft` from Lucide) labeled `"← Volver"` at the top; clicking calls `onBack()`
    - Export from `features/ai-assistant/components/ai-assistant-panel/panel-views/index.ts`
  - [ ] 2.7 Add "Historial" button to panel header and card header
    - In `ai-assistant-panel.tsx`: add a `Button` (variant `ghost`, size `sm`) with the `History` Lucide icon labeled `"Historial"` to `PanelHeaderContent`; pass `onHistory={() => setView('history')}` from `AiAssistantPanel`
    - In `navi-chat-card.tsx`: add the same `Button` to the card header; clicking sets `view` to `'history'`
  - [ ] 2.8 Wire `view` state into `AiAssistantPanel` and `NaviChatCard`
    - Add `const [view, setView] = useState<'chat' | 'history' | 'conversation'>('chat')` to both `AiAssistantPanel` and `NaviChatCard`
    - Add `const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null)`
    - Rendering priority: guard checks (`quotaExhausted`, `isConversationFull`) always take precedence; only render history views when neither guard is active
    - `view === 'history'`: render `ConversationListView` with `onSelectConversation` (sets `selectedConversationId` + sets `view` to `'conversation'` if closed; sets `view` back to `'chat'` if open/active) and `onBack={() => setView('chat')}`
    - `view === 'conversation'`: render `ConversationReadView` with `conversationId={selectedConversationId}` and `onBack={() => setView('history')}`
    - `view === 'chat'`: existing chat thread logic unchanged
    - Update exports in `features/ai-assistant/components/ai-assistant-panel/index.ts` as needed
  - [ ] 2.9 Verify history tests pass
    - Run ONLY the 3–5 tests written in 2.1
    - Do NOT run the full test suite

**Acceptance Criteria:**
- The 3–5 tests written in 2.1 pass
- `listConversationsForStore` returns ordered conversations with 80-char-truncated previews
- `ConversationListView` handles loading, empty, error, and populated states
- `ConversationReadView` renders past messages read-only with correct role mapping
- "Historial" button appears in both the panel header and the card header
- Guard checks (`quotaExhausted`, `isConversationFull`) always override the history views

---

### Area C — UX/UI Polish

#### Task Group 3: Link rendering, empty state, and searching animation (C1 + C2 + C3)
**Dependencies:** Task Group 1

- [ ] 3.0 Complete UX/UI polish layer
  - [ ] 3.1 Write 2–4 focused tests for polished components
    - Test that `ChatMessageList` renders an `<a>` tag with `target="_blank"` and `rel="noopener noreferrer"` when the assistant message contains a markdown link
    - Test that the empty state in `ChatMessageList` renders the `NaviMascot` component
    - Test that `NaviExpression` in `searching` state does not call `setInterval` and renders two overlapping mouth elements (`motion.circle` and `motion.line`)
    - Files: `__tests__/features/ai-assistant/chat-message-list.test.tsx`, `__tests__/features/ai-assistant/navi-expression.test.tsx`
  - [ ] 3.2 C1 — Add link renderer to `chat-message-list.tsx`
    - Open `features/ai-assistant/components/ai-assistant-panel/chat-message-list.tsx`
    - Add an `a` key to the `components` prop of `<ReactMarkdown>`:
      ```
      a: ({ href, children }) => (
        <a href={href} target="_blank" rel="noopener noreferrer" className="underline text-primary hover:opacity-80">
          {children}
        </a>
      )
      ```
    - No new dependencies required
  - [ ] 3.3 C2 — Improve empty state in `chat-message-list.tsx`
    - Import `NaviMascot` from `@/features/ai-assistant/components/lanzatito-mascot` (same import path used in `navi-chat-card.tsx`)
    - In the empty state JSX: add `<NaviMascot state="ready" size={72} />` above the welcome text
    - Replace the plain `"¿En qué te puedo ayudar hoy?"` with a two-line layout:
      - Bold line: `"¡Hola! Soy Navi"`
      - Subtitle line: existing text `"¿En qué te puedo ayudar hoy?"`
    - Keep the existing suggestion chips below — do not modify the chip logic
  - [ ] 3.4 C3 — Replace `setInterval` with declarative Framer Motion in `navi-expression.tsx`
    - Open `features/ai-assistant/components/lanzatito-mascot/navi-expression.tsx`
    - In the `searching` mouth branch: replace the `setInterval`-driven `searchingVariant` swap with two overlapping elements:
      - `<motion.circle>` for the `:O` open-mouth shape, animated with `animate={{ opacity: [1, 0] }}`, `transition={{ repeat: Infinity, repeatType: 'reverse', duration: 0.75 }}`
      - `<motion.line>` for the smirk shape, animated with `animate={{ opacity: [0, 1] }}` and the same transition (staggered via `delay: 0.75`)
    - Remove the `useEffect`, `useState`, and `useInterval`/`setInterval` logic from the `searching` branch entirely
    - `AnimatePresence` and `motion` are already imported — no new imports needed
    - Verify the rest of the expression states are unaffected
  - [ ] 3.5 Verify UX/UI polish tests pass
    - Run ONLY the 2–4 tests written in 3.1
    - Do NOT run the full test suite

**Acceptance Criteria:**
- The 2–4 tests written in 3.1 pass
- Markdown links in assistant messages render with `target="_blank"`, `rel="noopener noreferrer"`, and correct Tailwind classes
- The empty state shows `NaviMascot` above the two-line welcome layout; suggestion chips are unchanged
- The `searching` animation runs purely via declarative Framer Motion; no `setInterval` or `useEffect` for variant state

---

### Area D — Pathname-aware Proactive Bubble

#### Task Group 4: Route-aware bubble messages
**Dependencies:** Task Group 1

- [ ] 4.0 Complete proactive bubble layer
  - [ ] 4.1 Write 2–3 focused tests for bubble message selection
    - Test that `useNaviBubble('/dashboard')` picks a message from the dashboard array
    - Test that `useNaviBubble('/products/123')` picks a message from the products array
    - Test that `useNaviBubble('/unknown')` falls back to `BUBBLE_MESSAGES`
    - File: `__tests__/features/ai-assistant/use-navi-bubble.test.ts`
  - [ ] 4.2 Add `BUBBLE_MESSAGES_BY_ROUTE` to constants
    - Open `features/ai-assistant/constants/` (or the file where `BUBBLE_MESSAGES` lives, following existing naming)
    - Add `BUBBLE_MESSAGES_BY_ROUTE` as a `Record<string, string[]>` with keys:
      - `'/dashboard'` → 2–3 general tip messages
      - `'/products'` → 2–3 product-focused tip messages
      - `'/orders'` → 2–3 orders-focused tip messages
    - Keep existing `BUBBLE_MESSAGES` array unchanged as the default fallback
  - [ ] 4.3 Extend `useNaviBubble` to accept `pathname`
    - Open `features/ai-assistant/components/lanzatito-bubble/use-navi-bubble.ts`
    - Add optional `pathname?: string` parameter to the hook signature
    - Select the message array with simple `includes()` checks: iterate `BUBBLE_MESSAGES_BY_ROUTE` keys and pick the array for the first key the `pathname` includes; fall back to `BUBBLE_MESSAGES` when no key matches
    - `UseNaviBubbleResult` interface is unchanged — only internal selection logic changes
  - [ ] 4.4 Pass `pathname` from `AiAssistantPanel`
    - Open `features/ai-assistant/components/ai-assistant-panel/ai-assistant-panel.tsx`
    - `usePathname()` is already called in this component; pass it to `useNaviBubble(pathname)`
  - [ ] 4.5 Verify bubble tests pass
    - Run ONLY the 2–3 tests written in 4.1
    - Do NOT run the full test suite

**Acceptance Criteria:**
- The 2–3 tests written in 4.1 pass
- Bubble messages differ based on the current route segment
- Unknown/unmatched routes fall back to `BUBBLE_MESSAGES`
- `UseNaviBubbleResult` interface is unchanged; no new props added to any component

---

### Testing

#### Task Group 5: Test Review and Gap Analysis
**Dependencies:** Task Groups 1–4

- [ ] 5.0 Review existing tests and fill critical gaps only
  - [ ] 5.1 Review tests from Task Groups 1–4
    - Review the 2–4 tests from `use-navi-chat.test.ts` (Task 1.1)
    - Review the 3–5 tests from `list-conversations.test.ts` / `conversation-list-view.test.tsx` (Task 2.1)
    - Review the 2–4 tests from `chat-message-list.test.tsx` / `navi-expression.test.tsx` (Task 3.1)
    - Review the 2–3 tests from `use-navi-bubble.test.ts` (Task 4.1)
    - Total existing: approximately 9–16 tests
  - [ ] 5.2 Identify critical gaps for THIS feature only
    - Focus on end-to-end user workflows: does the history flow work when a conversation is open vs. closed? does the `isConversationFull` flag reset properly after `startNewConversation`?
    - Do NOT assess unrelated application coverage
    - Do NOT add edge-case, performance, or accessibility tests unless business-critical
  - [ ] 5.3 Write up to 8 additional strategic tests
    - Maximum 8 new tests to fill identified gaps
    - Suggested targets: integration test for the full history view flow (select → read → back), integration test for `isConversationFull` reset → new conversation flow, test for the `view` guard priority (quotaExhausted overrides history view)
    - Do NOT retest behaviors already covered by groups 1–4
  - [ ] 5.4 Run all feature-specific tests
    - Run ONLY the test files created in groups 1–4 plus any new files from 5.3
    - Expected total: approximately 17–24 tests
    - Do NOT run the entire application test suite
    - Verify all pass with `bun test path/to/test.test.ts`

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 17–24 tests total)
- Critical user workflows for this feature are covered
- No more than 8 additional tests added in gap-filling
- Test scope is limited to files under `__tests__/features/ai-assistant/`

---

## Execution Order

1. Task Group 1 — Bug Fixes (A1 + A2): no dependencies; unblocks all other groups
2. Task Group 2 — Conversation History (B): depends on Group 1 (uses `isConversationFull` guard logic)
3. Task Group 3 — UX/UI Polish (C1 + C2 + C3): depends on Group 1; can run in parallel with Group 2
4. Task Group 4 — Proactive Bubble (D): depends on Group 1; can run in parallel with Groups 2–3
5. Task Group 5 — Test Review and Gap Analysis: depends on Groups 1–4
