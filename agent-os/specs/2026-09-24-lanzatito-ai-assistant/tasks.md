# Task Breakdown: Lanzatito AI Assistant

## Overview

Total Task Groups: 9
Phases: Phase 1 (Backend), Phase 2 (UI + Mascot), Phase 3 (Write Tools), Phase 3 FUTURE (Expiry/Promotions), Testing

---

## Task List

### Phase 1 — Database Layer

#### Task Group 1: Prisma Models, Migration, and Conversation Data Layer
**Dependencies:** None

- [x] 1.0 Complete database layer for AI conversations
  - [x] 1.1 Write 2–6 focused tests for conversation and message data functions
    - Test: create a new `AiConversation` and verify it associates to the correct user and store
    - Test: append an `AiMessage` and verify it is readable from the conversation
    - Test: soft-cap enforcement — verify that fetching messages for a 100-message conversation returns the cap-reached flag from the data function
    - Test: fetch last N messages (10–15) for a conversation, verify order and count
    - Skip exhaustive CRUD coverage; focus only on the above critical paths
  - [x] 1.2 Add `AiMessageRole` enum to `prisma/schema.prisma`
    - Values: `USER`, `ASSISTANT`, `TOOL`
    - Use `@@map` convention already in use for other enums in the schema
  - [x] 1.3 Add `AiConversation` model to `prisma/schema.prisma`
    - Fields: `id` (cuid), `userId` (String), `storeId` (String), `closedAt` (DateTime?), `createdAt` (DateTime @default(now())), `updatedAt` (DateTime @updatedAt)
    - Relations: `user User`, `store Store`, `messages AiMessage[]`
    - `@@map("ai_conversations")`
  - [x] 1.4 Add `AiMessage` model to `prisma/schema.prisma`
    - Fields: `id` (cuid), `conversationId` (String), `role` (AiMessageRole), `content` (String @db.Text), `imageUrls` (String[]), `createdAt` (DateTime @default(now()))
    - Relation: `conversation AiConversation`
    - `@@map("ai_messages")`
    - No `updatedAt` — messages are append-only; never individually deleted
  - [x] 1.5 Extend existing `User` model: add `aiConversations AiConversation[]` relation
  - [x] 1.6 Extend existing `Store` model: add `aiConversations AiConversation[]` relation
  - [x] 1.7 Generate and run Prisma migration
    - File: `prisma/migrations/YYYYMMDD_add_ai_conversation_message/migration.sql`
    - Add indexes on `ai_conversations(user_id)`, `ai_conversations(store_id)`, `ai_messages(conversation_id)`, `ai_messages(created_at)`
    - Verify migration runs without error locally
  - [x] 1.8 Create data layer functions under `features/ai-assistant/data/`
    - `find-or-create-conversation.data.ts` — upsert an open conversation for a (userId, storeId) pair; if no open conversation exists, create one
    - `get-conversation-messages.data.ts` — fetch last N messages (param, default 15) ordered by `createdAt ASC`; also return total count for soft-cap check
    - `append-message.data.ts` — insert a single `AiMessage` record; used for both user and assistant turns
    - `close-conversation.data.ts` — set `closedAt = now()` on a conversation; used by eviction job
    - `list-evictable-conversations.data.ts` — query conversations where `closedAt IS NOT NULL` and `updatedAt < now() - retentionDays`; ordered by `updatedAt ASC` (FIFO)
    - `delete-conversation.data.ts` — hard-delete a conversation and all its messages (used by eviction only; messages deleted via cascade)
    - Each file exports a single named function following the `.data.ts` suffix convention
  - [x] 1.9 Export all data functions from `features/ai-assistant/data/index.ts`
  - [x] 1.10 Ensure database layer tests pass
    - Run ONLY the 2–6 tests written in 1.1
    - Verify migrations run cleanly
    - Do NOT run the full test suite at this stage

**Acceptance Criteria:**
- The 2–6 tests from step 1.1 pass
- Migration runs without errors
- `AiConversation` and `AiMessage` models exist with correct fields, relations, and `@@map` names
- `User` and `Store` models have the new reverse relations
- All six data functions are individually importable and typed

---

#### Task Group 2: Types, Constants, and Quota Infrastructure
**Dependencies:** Task Group 1

- [x] 2.0 Complete types, constants, and quota data/service layer
  - [x] 2.1 Write 2–5 focused tests for quota enforcement logic
    - Test: `checkQuotaService` returns `allowed: true` when `callsUsed` is below the plan limit
    - Test: `checkQuotaService` returns `allowed: false` when `callsUsed` equals the plan limit (FREE = 20)
    - Test: `incrementCallsUsedService` upserts an `AiUsage` record for the current month's `periodStart` and increments `callsUsed` by 1
    - Skip testing token tracking (internal only, no UX impact)
  - [x] 2.2 Define all feature types in `features/ai-assistant/types/ai-assistant.types.ts`
    - `MascotState`: `'pensando' | 'buscando' | 'error' | 'listo'`
    - `AiChatRequest`: `{ conversationId?: string; message: string; storeId: string }`
    - `AiChatErrorResponse`: `{ code: 'QUOTA_EXCEEDED' | 'CONVERSATION_FULL' | 'UNAUTHORIZED' | 'INTERNAL_ERROR'; message: string }`
    - `QuotaStatus`: `{ allowed: boolean; used: number; limit: number; remaining: number }`
    - `ConversationContext`: `{ conversationId: string; messageCount: number; isAtSoftCap: boolean }`
    - Export all types from `features/ai-assistant/types/index.ts`
  - [x] 2.3 Define constants in `features/ai-assistant/constants/ai-assistant.constants.ts`
    - `QUOTA_LIMITS`: `{ FREE: 20, PRO: 100, ENTERPRISE: 1000 }`
    - `CONTEXT_WINDOW_SIZE`: `15` (messages passed to model)
    - `CONVERSATION_SOFT_CAP`: `100` (messages per conversation)
    - `RETENTION_DAYS`: `{ FREE: 7, PRO: 30, ENTERPRISE: 90 }`
    - `AI_NAMESPACE_KEY`: `'aiAssistant'` (i18n namespace)
    - `PANEL_LOCALSTORAGE_KEY`: `'lanzatito_panel_open'`
    - `AI_CHAT_ROUTE`: `'/api/ai/chat'`
    - Export from `features/ai-assistant/constants/index.ts`
  - [x] 2.4 Create quota data functions under `features/ai-assistant/data/`
    - `get-ai-usage.data.ts` — find or upsert the `AiUsage` record for (userId, current month `periodStart`); return the record
    - `increment-calls-used.data.ts` — atomically increment `callsUsed` by 1 on the current period record using Prisma `update` with `increment`
    - `increment-tokens-used.data.ts` — atomically increment `tokensUsed` by the given count on the current period record (used in `onFinish` callback only)
    - `periodStart` helper: pure function `getCurrentPeriodStart(): Date` — returns the first day of the current UTC month at midnight
  - [x] 2.5 Create quota service in `features/ai-assistant/services/check-quota.service.ts`
    - Accepts `{ userId: string; planType: string }` 
    - Calls `getAiUsageData` to get current usage
    - Looks up the limit from `QUOTA_LIMITS` by plan
    - Returns `QuotaStatus`
  - [x] 2.6 Create token tracking service in `features/ai-assistant/services/track-token-usage.service.ts`
    - Accepts `{ userId: string; tokensUsed: number }`
    - Calls `incrementTokensUsedData`; fire-and-forget (no return value needed in the Route Handler)
  - [x] 2.7 Ensure quota infrastructure tests pass
    - Run ONLY the 2–5 tests written in 2.1

**Acceptance Criteria:**
- The 2–5 tests from step 2.1 pass
- All types are importable from `features/ai-assistant/types`
- All constants are importable from `features/ai-assistant/constants`
- Quota check correctly blocks at plan limits and allows below limits
- `periodStart` calculation always returns midnight UTC on the 1st of the current month

---

#### Task Group 3: Streaming Route Handler and AI Read Tools
**Dependencies:** Task Groups 1 and 2

- [x] 3.0 Complete streaming Route Handler and Phase 1 AI read tools
  - [x] 3.1 Write 2–6 focused tests for the Route Handler and read tools
    - Test: `POST /api/ai/chat` with an unauthenticated request returns 401
    - Test: `POST /api/ai/chat` when quota is exhausted returns 429 with `code: 'QUOTA_EXCEEDED'`
    - Test: `POST /api/ai/chat` when conversation is at soft cap returns 422 with `code: 'CONVERSATION_FULL'`
    - Test: `buildSystemPrompt` service returns a string containing the store name and locale
    - Skip testing the full streaming response in integration tests (too heavy); stub `streamText` in unit tests
  - [x] 3.2 Create Yup validation schema for the chat request in `features/ai-assistant/schemas/ai-chat-request.schema.ts`
    - Validates: `conversationId` (string optional), `message` (string required, min 1, max 4000), `storeId` (string required, cuid)
    - Export inferred type `AiChatRequestInput` from the schema
  - [x] 3.3 Create system prompt builder service in `features/ai-assistant/services/build-system-prompt.service.ts`
    - Accepts `{ storeName: string; storeId: string; locale: 'es' | 'en' }`
    - Returns a complete system prompt string containing: Lanzatito persona description, store name, store ID, language instruction (respond in the locale's language)
    - Persona text: friendly, concise, helpful store assistant; always refers to itself as Lanzatito
  - [x] 3.4 Create read tool data functions under `features/ai-assistant/data/`
    - `list-products-for-ai.data.ts` — fetch up to 50 active products for a storeId (name, price, stock, category); reuse existing Prisma `product` model; no new schema changes
    - `list-branches-for-ai.data.ts` — fetch all branches for a storeId (name, address, isActive)
    - `get-stats-for-ai.data.ts` — compute: revenue last 30 days, total order count in that period, top 3–5 products by order line quantity, percentage change vs the prior 30-day period; leverage existing order/orderLine Prisma models
  - [x] 3.5 Define AI read tool objects in `features/ai-assistant/services/ai-tools.service.ts`
    - Use Vercel AI SDK v4 `tool()` helper with a Zod parameter schema and `execute` function for each tool
    - `list_products`: no required parameters (storeId injected via closure); calls `listProductsForAiData`
    - `list_branches`: no required parameters; calls `listBranchesForAiData`
    - `get_stats`: no required parameters; calls `getStatsForAiData`
    - The `storeId` is captured in the closure from the Route Handler — tools never accept storeId as a user-provided parameter
    - Export `buildReadTools(storeId: string)` factory function
  - [x] 3.6 Create the streaming Route Handler at `app/api/ai/chat/route.ts`
    - `export async function POST(request: Request)`
    - Authentication: validate Supabase Auth session; return 401 JSON if unauthenticated
    - Parse and validate body with the Yup schema from step 3.2; return 400 on validation failure
    - Resolve active store: verify the storeId from the body belongs to the authenticated user; return 403 if not
    - Quota check: call `checkQuotaService`; return 429 `{ code: 'QUOTA_EXCEEDED', message: '...' }` if blocked
    - Conversation resolution: call `findOrCreateConversationData`; check soft cap; return 422 `{ code: 'CONVERSATION_FULL' }` if at cap
    - Persist user message: call `appendMessageData` with `role: 'USER'` before calling `streamText`
    - Load history: call `getConversationMessagesData(conversationId, CONTEXT_WINDOW_SIZE)` and map to Vercel AI SDK message format
    - Build system prompt: call `buildSystemPromptService`
    - Call `streamText` from `@ai-sdk/google` using model from `process.env.AI_MODEL_ID`; pass tools from `buildReadTools(storeId)`; include `onFinish` callback
    - `onFinish` callback: call `appendMessageData` with `role: 'ASSISTANT'` and the full text; call `incrementCallsUsedData`; call `trackTokenUsageService` with response usage tokens (fire-and-forget)
    - Return `result.toUIMessageStreamResponse()` for Vercel AI SDK v6 client compatibility (equivalent to `toDataStreamResponse()` in v4)
    - Error handling: manual try/catch returning `Response.json({ code: 'INTERNAL_ERROR', message: '...' }, { status: 500 })`
    - Do NOT use `actionWrapper` here — Route Handlers return `Response` directly
  - [x] 3.7 Create non-streaming server actions in `features/ai-assistant/actions/`
    - `load-conversation-history.action.ts` — wrapped with `actionWrapper`; accepts `{ conversationId: string }`; calls `getConversationMessagesData`; returns message array for initial hydration of the chat panel
    - `get-quota-status.action.ts` — wrapped with `actionWrapper`; accepts `{ userId: string; planType: string }`; calls `checkQuotaService`; returns `QuotaStatus`
    - Export both from `features/ai-assistant/actions/index.ts`
  - [x] 3.8 Add `AI_MODEL_ID` environment variable
    - Add to `.env.example` with value `gemini-2.0-flash` as the suggested default
    - Document in a comment that any `@ai-sdk/google` compatible model ID is accepted
  - [x] 3.9 Ensure Route Handler and read tool tests pass
    - Run ONLY the 2–6 tests written in 3.1

**Acceptance Criteria:**
- The 2–6 tests from step 3.1 pass
- Unauthenticated requests return 401
- Quota-exceeded requests return 429 with structured error
- Soft-cap-exceeded requests return 422 with structured error
- Authenticated, within-quota requests initiate a `streamText` call and return a streaming response
- User message is persisted before the model call; assistant message is persisted in `onFinish`
- `callsUsed` is incremented by 1 per user turn
- `tokensUsed` is incremented from response usage metadata

---

#### Task Group 4: Eviction Background Job
**Dependencies:** Task Group 1 and 2 (constants for retention days)

- [x] 4.0 Complete the conversation eviction background job
  - [x] 4.1 Create eviction service in `features/ai-assistant/services/evict-conversations.service.ts`
    - Accepts `{ planType: string }` (or runs for all plans in one pass)
    - Looks up `RETENTION_DAYS[planType]` from constants
    - Calls `listEvictableConversationsData` to get candidates
    - Calls `deleteConversationData` for each candidate in FIFO order
    - Returns count of evicted conversations (for logging)
  - [x] 4.2 Create the eviction cron Route Handler at `app/api/ai/evict/route.ts`
    - `export async function POST(request: Request)`
    - Authenticate using an internal secret header (`x-internal-secret`) compared against `process.env.AI_EVICTION_SECRET`; return 401 if mismatch
    - Call `evictConversationsService` for all plan types
    - Return `Response.json({ evicted: count })` on success
    - Manual try/catch error handling (no `actionWrapper` — Route Handler)
  - [x] 4.3 Add `AI_EVICTION_SECRET` to `.env.example` with a placeholder value
  - [x] 4.4 Document the eviction endpoint in a comment at the top of the route file
    - Note: call `POST /api/ai/evict` with `x-internal-secret: <secret>` header from a Vercel Cron Job or external scheduler (e.g., daily at 03:00 UTC)

**Acceptance Criteria:**
- Eviction route rejects requests without the correct internal secret
- Eviction service identifies eligible conversations by plan retention days
- Conversations are deleted in FIFO order (oldest `updatedAt` first)
- Entire conversations are evicted (never mid-conversation cuts)

---

### Phase 2 — Mascot and Chat Panel UI

#### Task Group 5: Lanzatito Mascot SVG Component with Animations
**Dependencies:** None (can be developed in parallel with Task Groups 1–4)

- [x] 5.0 Complete the Lanzatito animated mascot SVG component
  - [x] 5.1 Write 2–5 focused tests for the mascot component
    - Test: mascot renders without crashing for each of the four `MascotState` values (`pensando`, `buscando`, `error`, `listo`)
    - Test: the correct iris color class/attribute is applied for each state (spot-check `listo` = green, `error` = red/pink)
    - Skip snapshot tests; use accessible query or data-testid attribute checks
  - [x] 5.2 Create the base static SVG rocket body in `features/ai-assistant/components/lanzatito-mascot/lanzatito-body.tsx`
    - A Server-compatible (no hooks) pure SVG component: orange/red outline (`stroke="#E86A2E"`), white body fill, symmetric triangular fins, tapered nose cone, orange flame thruster
    - Export exact path data derived from the `lanzatito_ojo_unico.png` reference sheet proportions
    - The body, fins, and nose cone paths are static — they never animate
    - The flame path is a separate named element so it can receive a `fill` prop for the `error` state recolor
    - Props interface in `features/ai-assistant/types/ai-assistant.types.ts`: `LanzatitoBodyProps { flameColor?: string }`
  - [x] 5.3 Create the animated eye element in `features/ai-assistant/components/lanzatito-mascot/lanzatito-eye.tsx`
    - `"use client"` — uses Framer Motion `motion.circle`/`motion.ellipse`
    - Three concentric SVG elements with Framer Motion `animate` prop:
      - Iris ring: `stroke` and `fill` interpolated from state color via Framer Motion (not CSS transitions)
        - `pensando` iris = `#60BFFF`, `buscando` iris = `#3A9FE0`, `error` iris = `#FF6B7A`, `listo` iris = `#4ADE80`
      - Pupil dot: dark circle (`#1A1A2E` default; `#CC2233` for `error`); `cy` shifts downward for `buscando` state
      - White highlight spot: small static white circle in upper-right quadrant of the iris; no animation needed
    - Props: `{ state: MascotState }` (from `features/ai-assistant/types`)
    - Use Framer Motion `animate={{ stroke: irisColor, fill: irisColor }}` with `transition={{ duration: 0.35, ease: 'easeOut' }}`
  - [x] 5.4 Create the animated brow and mouth in `features/ai-assistant/components/lanzatito-mascot/lanzatito-expression.tsx`
    - `"use client"` — uses Framer Motion `motion.path`
    - Brow: a short SVG arc path above the eye; animate `rotate` transform
      - `pensando` / `buscando`: flat arc (0°), `error`: rotated inward-downward (negative angle toward center), `listo`: rotated upward (positive angle, arching happy)
    - Mouth: a short SVG curve path below the eye; animate `d` attribute (path morphing) OR use `scaleY` + `translateY` trick to avoid complex path interpolation
      - `pensando`: neutral dash (slight flat curve), `buscando`: neutral dash, `error`: downward frown, `listo`: upward smile
    - Props: `{ state: MascotState }`
  - [x] 5.5 Create state overlay components in `features/ai-assistant/components/lanzatito-mascot/lanzatito-overlays.tsx`
    - `"use client"` — uses Framer Motion `AnimatePresence` + `motion.g`/`motion.div`
    - Four conditional overlays, each wrapped in `AnimatePresence` with `initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}`:
      - `pensando`: three ascending blue circles (SVG `<circle>` elements), staggered entry via `transition.delay`; positioned upper-left of the body
      - `buscando`: Lucide `Search` icon (or SVG magnifying glass path); positioned right of the body
      - `listo`: two four-pointed SVG sparkle stars, one left and one right of the body, staggered entry
      - `error`: no overlay element; the `error` state visual change is entirely in eye color, expression, and flame recolor — no additive overlay needed
    - Props: `{ state: MascotState }`
  - [x] 5.6 Create the body animation wrapper in `features/ai-assistant/components/lanzatito-mascot/lanzatito-body-motion.tsx`
    - `"use client"` — wraps the static `LanzatitoBody` SVG in a `motion.div`
    - Idle float/bob: continuous `animate={{ y: [0, -6, 0] }}` with `transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }}`
    - Thinking tilt (`pensando`): add `rotate: -4` to the idle animation when state is `pensando`; return to `rotate: 0` for other states
    - Response pulse (`listo`): add a `scale: [1, 1.06, 1]` keyframe in the animate object when state is `listo`; single pulse, not looping
    - All animation via Framer Motion `animate` prop only — no `@keyframes`, no CSS animation, no geometric SVG redraw
    - Props: `{ state: MascotState; flameColor?: string }`
  - [x] 5.7 Compose the final mascot component in `features/ai-assistant/components/lanzatito-mascot/lanzatito-mascot.tsx`
    - `"use client"`
    - Composes `LanzatitoBodyMotion`, `LanzatitoEye`, `LanzatitoExpression`, `LanzatitoOverlays` inside a single `<svg viewBox>` or a positioned `<div>` container
    - Derives `flameColor` from state: `error` = `#FF4444`, all others = `#FF9500` (standard orange)
    - Props interface `LanzatitoMascotProps { state: MascotState; size?: number }` in `features/ai-assistant/types`
    - Exports `LanzatitoMascot` as named export
  - [x] 5.8 Export all mascot components from `features/ai-assistant/components/lanzatito-mascot/index.ts`
  - [x] 5.9 Ensure mascot tests pass
    - Run ONLY the 2–5 tests from step 5.1

**Visual Reference:** `planning/visuals/lanzatito_ojo_unico.png`
- Pensando: light blue iris `#60BFFF`, three ascending blue dots upper-left, flat brow, neutral dash mouth
- Buscando: deeper blue iris `#3A9FE0`, pupil shifted lower, magnifying glass right of body, dot detail on body
- Error: red/pink iris `#FF6B7A`, darker red pupil `#CC2233`, brows angled inward-down (frown brow), downward mouth, flame recolored `#FF4444`
- Listo: green iris `#4ADE80`, upward brow arcs, upward smile, two four-pointed sparkle stars flanking the body

**Acceptance Criteria:**
- The 2–5 tests from step 5.1 pass
- Mascot renders all four states without runtime errors
- Eye iris color transitions smoothly between states using Framer Motion (not CSS)
- Brow and mouth expression changes are visible between states
- State overlays (dots, magnifying glass, sparkle stars) animate in/out with opacity + y
- Idle float/bob runs continuously via translateY loop in `pensando` and `buscando` states
- Tilt applies when `pensando`; scale-pulse fires once when `listo`
- No geometric SVG path redraws — only `transform` and `opacity` changes via Framer Motion

---

#### Task Group 6: Chat Panel UI and Layout Integration
**Dependencies:** Task Groups 2, 3, and 5

- [ ] 6.0 Complete the floating chat panel and layout integration
  - [ ] 6.1 Write 2–6 focused tests for the chat panel
    - Test: `AiAssistantPanel` renders the trigger button without crashing
    - Test: clicking the trigger button toggles panel open/closed (check aria-expanded or visible content)
    - Test: submitting a message with Enter key dispatches the expected fetch call (mock `fetch`)
    - Test: Shift+Enter in the textarea inserts a newline without submitting
    - Skip testing streaming incremental rendering (too complex for unit tests)
  - [ ] 6.2 Create the custom `useLanzatitoPanel` hook in `features/ai-assistant/hooks/use-lanzatito-panel.ts`
    - `"use client"` hook (file-level directive at top of file, not in function body)
    - Manages `isOpen: boolean` state
    - On mount via `useLayoutEffect`: reads `localStorage.getItem(PANEL_LOCALSTORAGE_KEY)` and sets initial state to avoid flicker
      - Reference pattern: `features/layout/providers/private-header-provider.tsx`
    - On every open/close change: writes `localStorage.setItem(PANEL_LOCALSTORAGE_KEY, ...)` as a side effect
    - Returns `{ isOpen, open, close, toggle }`
  - [ ] 6.3 Create the `useLanzatitoChat` hook in `features/ai-assistant/hooks/use-lanzatito-chat.ts`
    - `"use client"` hook
    - Manages: `messages` array (hydrated on mount via `loadConversationHistoryAction`), `conversationId`, `mascotState: MascotState`, `isStreaming: boolean`, `quotaStatus: QuotaStatus | null`
    - Fetches quota on mount via `getQuotaStatusAction`
    - `sendMessage(text: string)`: sets `mascotState` to `'pensando'`, calls `fetch(AI_CHAT_ROUTE, { method: 'POST', body: ... })`, reads the `ReadableStream` incrementally, appends streamed chunks to the assistant message in local state, sets `mascotState` to `'buscando'` when a tool-call chunk is detected (via Vercel AI SDK stream data protocol), sets `mascotState` to `'listo'` when the stream finishes, sets `mascotState` to `'error'` on network or 4xx/5xx error
    - Increments local `quotaStatus.used` optimistically on send; re-fetches actual quota on stream completion
    - Returns `{ messages, conversationId, mascotState, isStreaming, quotaStatus, sendMessage, startNewConversation }`
  - [ ] 6.4 Create the chat message list component in `features/ai-assistant/components/ai-assistant-panel/chat-message-list.tsx`
    - `"use client"`
    - Renders a scrollable list of `AiMessage` objects
    - User messages: right-aligned bubble using Tailwind utility classes and the existing design system palette (do not add custom colors)
    - Assistant messages: left-aligned; render markdown text (use existing markdown renderer if available, otherwise plain text with line-break support)
    - Streaming assistant message: displays incrementally as chunks arrive; show a blinking cursor at the end while `isStreaming` is true
    - Props interface in `features/ai-assistant/types/ai-assistant.types.ts`
  - [ ] 6.5 Create the panel input component in `features/ai-assistant/components/ai-assistant-panel/chat-input.tsx`
    - `"use client"`
    - A shadcn/ui `Textarea` (from `@/features/shadcn/ui/textarea`) with controlled value
    - `onKeyDown`: submit on Enter (without Shift modifier); insert newline on Shift+Enter
    - Disabled when `isStreaming` is true or when quota is exhausted
    - Props: `{ onSubmit: (text: string) => void; disabled?: boolean }` — defined in types file
  - [ ] 6.6 Create the quota counter display in `features/ai-assistant/components/ai-assistant-panel/quota-counter.tsx`
    - `"use client"`
    - Renders the i18n string `t('aiAssistant.quotaRemaining', { remaining: quotaStatus.remaining })` — e.g., "12 mensajes restantes este mes"
    - Hidden when `quotaStatus` is null (loading) or `quotaStatus.limit === 0`
    - Props: `{ quotaStatus: QuotaStatus | null }` — defined in types file
  - [ ] 6.7 Create the three panel view states in `features/ai-assistant/components/ai-assistant-panel/panel-views/`
    - `chat-thread-view.tsx`: `ChatMessageList` + `QuotaCounter` + `ChatInput` stacked; uses `useLanzatitoChat`
    - `quota-exhausted-view.tsx`: Lanzatito in `error` state, i18n message explaining quota is exhausted, link/button to view plan (no specific route requirement — use `#` as placeholder if billing route is unknown)
    - `conversation-full-view.tsx`: Lanzatito in `listo` state, i18n message explaining the 100-message cap, a "Iniciar nueva conversación" button that calls `startNewConversation`
  - [ ] 6.8 Create the main `AiAssistantPanel` component in `features/ai-assistant/components/ai-assistant-panel/ai-assistant-panel.tsx`
    - `"use client"`
    - Uses `useLanzatitoPanel` for open/close state
    - Trigger button: fixed position, bottom-right, above mobile bottom nav — reference z-index layering from `features/global/components/notification-bell/notification-bell.tsx`; use the same Tailwind `z-*` class already used by the notification bell
    - Trigger button content: `LanzatitoMascot` at small size (40×40 px) when panel is closed; transforms to a close icon (Lucide `X`) when open
    - Panel container: uses Framer Motion `AnimatePresence` + `motion.div` for slide-in/slide-out animation
      - Reference the `gooeySidebarContainerVariants` pattern from `features/global/components/gooey-sidebar/gooey-sidebar.tsx`
      - Panel enters from bottom-right: `initial={{ opacity: 0, scale: 0.92, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.92, y: 16 }}`
    - Panel header: `LanzatitoMascot` at medium size (64×64 px) displaying the current `mascotState`, plus the panel title ("Lanzatito" via i18n)
    - Panel body: switches between the three views from step 6.7 based on quota status and soft-cap flag
    - Responsive: on mobile (< 768 px), the panel fills the bottom portion of the viewport (drawer style); on desktop, it is a fixed-width panel (320–380 px) anchored bottom-right
      - Reference the Popover (desktop) / Drawer (mobile) pattern in `notification-bell.tsx` for the responsive container
    - Props interface: none (self-contained); export as named export
  - [ ] 6.9 Add i18n strings to `messages/es.json` and `messages/en.json` under the `aiAssistant` namespace key
    - Keys required (minimum): `title`, `inputPlaceholder`, `quotaRemaining`, `quotaExhausted`, `quotaExhaustedDescription`, `conversationFull`, `conversationFullDescription`, `startNewConversation`, `thinking`, `searching`, `done`, `error`, `sendButton`, `closePanel`
    - Spanish strings: natural, friendly tone matching the app's voice
    - English strings: equivalent friendly translations
  - [ ] 6.10 Integrate `AiAssistantPanel` into the private layout
    - Locate the private layout file (same level as `NotificationBell`) — likely `features/layout/components/private-layout.tsx` or `app/[locale]/(private)/layout.tsx`
    - Import and render `<AiAssistantPanel />` alongside `<NotificationBell />`
    - Confirm it does NOT appear on any public storefront route
  - [ ] 6.11 Export all panel components from `features/ai-assistant/components/ai-assistant-panel/index.ts`
  - [ ] 6.12 Ensure chat panel tests pass
    - Run ONLY the 2–6 tests written in step 6.1

**Acceptance Criteria:**
- The 2–6 tests from step 6.1 pass
- Panel is visible on all authenticated admin pages and absent from public storefront pages
- Open/closed state survives a page refresh (persisted in `localStorage`)
- Submitting a message via Enter streams the response incrementally into the UI
- Shift+Enter inserts a newline without submitting
- Input and send button are disabled while streaming is in progress
- Quota counter updates after each message
- Quota-exhausted view is shown when `quotaStatus.allowed === false`
- Conversation-full view is shown when the 100-message soft cap is reached
- Mascot state transitions: `pensando` on send, `buscando` during tool calls, `listo` on finish, `error` on failure
- Panel open/close animates with Framer Motion; mascot idle float/bob runs continuously
- All static UI text is served via next-intl message keys — nothing hardcoded in JSX

---

### Phase 3 — AI Write Tools

#### Task Group 7: Write Tools and Product Card Confirmation
**Dependencies:** Task Groups 3 and 6

- [ ] 7.0 Complete AI write tools and product card confirmation animation
  - [ ] 7.1 Write 2–5 focused tests for write tools
    - Test: `create_product` tool's `execute` function creates a product when given valid `name`, `price`, `stock`, and the product belongs to the correct store
    - Test: `create_product` tool's `execute` function returns an error when the store authorization check fails (storeId mismatch)
    - Test: `edit_product` tool's `execute` function applies partial updates and verifies only the specified fields changed
    - Skip testing the confirmation card animation (visual, not unit-testable)
  - [ ] 7.2 Create the write tool data functions under `features/ai-assistant/data/`
    - `create-product-from-ai.data.ts` — delegates to the existing product creation data/service layer in `features/products/`; do not duplicate product creation logic; accept `{ storeId, name, price, stock, category?, description? }` and return the created product
    - `update-product-from-ai.data.ts` — fetches the existing product by `productId`, verifies it belongs to `storeId`, merges provided fields, persists via Prisma update; return the updated product
  - [ ] 7.3 Extend `ai-tools.service.ts` with write tool definitions
    - `create_product`: Zod schema with `name` (string), `price` (number positive), `stock` (int nonnegative), `category` (string optional), `description` (string optional)
      - `execute`: calls `createProductFromAiData`; on success, returns a structured response `{ success: true, product: {...}, artifact: 'product_card' }` — the `artifact` field signals the panel to render the confirmation card
      - After successful creation, call `revalidatePath` for the products list route (e.g., `/(private)/products`)
    - `edit_product`: Zod schema with `productId` (string required) + any subset of the create fields as optional
      - `execute`: calls `updateProductFromAiData`; same structured response pattern with `artifact: 'product_card'`
      - After successful edit, call `revalidatePath` for the product detail route
    - Export updated `buildWriteTools(storeId: string)` factory; compose with `buildReadTools` in the Route Handler
  - [ ] 7.4 Update the Route Handler at `app/api/ai/chat/route.ts` to include write tools
    - Replace `buildReadTools(storeId)` with `{ ...buildReadTools(storeId), ...buildWriteTools(storeId) }` in the `tools` passed to `streamText`
    - No other Route Handler changes needed
  - [ ] 7.5 Create the product card confirmation component in `features/ai-assistant/components/ai-assistant-panel/product-card-artifact.tsx`
    - `"use client"`
    - Wraps the existing `ProductCard` from `features/products/components/product-card.tsx` in a `motion.div`
    - Entry animation: `initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: 'easeOut' }}`
    - Do NOT modify `ProductCard` itself — wrap only
    - Rendered inline in the chat thread below the assistant's text response when the assistant message contains `artifact: 'product_card'`
    - Props: `{ product: Product }` — use the existing `Product` type from `features/products/types/`
  - [ ] 7.6 Update `ChatMessageList` (from step 6.4) to detect and render product card artifacts
    - After rendering an assistant message's text content, check if the parsed message data includes `artifact: 'product_card'`
    - If yes, render `<ProductCardArtifact product={...} />` below the text bubble
    - The artifact data is extracted from the structured JSON the tool's `execute` returns (transmitted via the Vercel AI SDK data stream)
  - [ ] 7.7 Ensure write tool tests pass
    - Run ONLY the 2–5 tests from step 7.1

**Acceptance Criteria:**
- The 2–5 tests from step 7.1 pass
- "Create a product called X, price Y, stock Z" in chat creates a product in the database
- The `ProductCard` for the newly created product animates into view inside the chat panel
- Store authorization is enforced — write tools reject operations on products from a different store
- `revalidatePath` is called so the products list page reflects the new/edited product on next navigation
- Edit tool fetches the existing product, applies only the specified fields, and returns the updated product card

---

### Phase 3 FUTURE — Expiry and Promotions AI Tools

#### Task Group 8: [FUTURE] Expiry Management and Sale Event Tools
**Dependencies:** Task Group 7
**Status: DEFERRED — Do not implement in the initial sprint. These tasks are captured here for planning visibility only. They require the `product-expiry` module (already in the codebase) and a `sale_event` / promotion model that may require its own spec.**

- [ ] 8.0 [FUTURE] Expiry-aware AI tools
  - [ ] 8.1 [FUTURE] Define `get_expiring_products` AI tool
    - Zod schema: `{ daysAhead?: number }` (default 7)
    - `execute`: reads from the existing `product-expiry` module's data layer to fetch products expiring within `daysAhead` days for the current store
    - Returns a list of `{ productId, name, expiryDate, stock }` objects
    - Add to `buildReadTools` factory (read-only, no write side effects)
  - [ ] 8.2 [FUTURE] Define `suggest_sale_event` AI tool
    - Accepts a list of `productIds` and a `discountPercent`
    - `execute`: creates a `sale_event` (promotion) record using the promotion/sale_event data layer
    - This tool requires a promotional model in Prisma — coordinate with the promotions feature spec before implementing
    - Returns the created `sale_event` and an `artifact: 'sale_event_card'` marker for a future confirmation card
  - [ ] 8.3 [FUTURE] Create `SaleEventArtifact` confirmation card component
    - Mirrors the pattern of `ProductCardArtifact` but for the sale event confirmation
  - [ ] 8.4 [FUTURE] Add i18n strings for expiry tool responses and sale event confirmation UI

**Note:** The `product-expiry` module exists in the codebase. The `sale_event` model may not — verify before implementing 8.2. These tasks do not block Phase 1, 2, or 3 completion.

---

### Testing

#### Task Group 9: Test Review and Gap Analysis
**Dependencies:** Task Groups 1–7

- [ ] 9.0 Review existing feature tests and fill critical gaps
  - [ ] 9.1 Review all tests written in Task Groups 1–7
    - Review 2–6 tests from Group 1 (conversation data layer)
    - Review 2–5 tests from Group 2 (quota enforcement)
    - Review 2–6 tests from Group 3 (Route Handler + read tools)
    - Review 2–5 tests from Group 5 (mascot component)
    - Review 2–6 tests from Group 6 (chat panel UI)
    - Review 2–5 tests from Group 7 (write tools)
    - Approximate total existing tests: 12–33 tests
  - [ ] 9.2 Identify critical coverage gaps for this feature only
    - Focus on: end-to-end user workflows (send message → quota decrement → message persisted), cross-group integration points, and the three panel view transitions
    - Do NOT assess gaps in unrelated features or the full application test suite
    - Skip: edge cases for i18n string formatting, visual/animation assertions, performance benchmarks
  - [ ] 9.3 Write up to 10 additional strategic tests to fill identified critical gaps
    - Suggested candidates (adapt based on actual gap analysis):
      - Integration: authenticated user sends a message → `AiUsage.callsUsed` incremented by 1 (end-to-end through Route Handler mock)
      - Integration: quota at limit → Route Handler returns 429 → chat panel renders quota-exhausted view
      - Integration: conversation at 100 messages → Route Handler returns 422 → chat panel renders conversation-full view
      - Unit: `getCurrentPeriodStart()` returns midnight UTC on the 1st of the current month for any given date
      - Unit: `evictConversationsService` respects plan retention days and evicts in FIFO order
    - Do NOT add more than 10 new tests in this task group
  - [ ] 9.4 Run all feature-specific tests
    - Run ONLY tests in `__tests__/features/ai-assistant/` (plus any relevant test for updated shared files)
    - Expected total: approximately 22–43 tests
    - Do NOT run the entire application test suite
    - All tests must pass before marking this task group complete

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 22–43 tests total)
- No more than 10 additional tests added in step 9.3
- Critical user workflows (send message, quota check, conversation persistence, write tool confirmation) have test coverage
- Testing is scoped exclusively to the `ai-assistant` feature

---

## Execution Order

Recommended implementation sequence — parallelism opportunities are noted:

1. **Task Group 1** — Database Layer (no dependencies; start immediately)
2. **Task Group 2** — Types, Constants, Quota Infrastructure (depends on Group 1)
3. **Task Group 4** — Eviction Job (depends on Groups 1 and 2; can be done alongside Group 3)
4. **Task Group 3** — Streaming Route Handler + Read Tools (depends on Groups 1 and 2)
5. **Task Group 5** — Lanzatito Mascot SVG (no external deps; can run in parallel with Groups 1–4)
6. **Task Group 6** — Chat Panel UI + Layout Integration (depends on Groups 2, 3, and 5)
7. **Task Group 7** — Write Tools + Product Card Confirmation (depends on Groups 3 and 6)
8. **Task Group 8** — [FUTURE / DEFERRED] Expiry and Promotions Tools (do not block on this)
9. **Task Group 9** — Test Review and Gap Analysis (depends on Groups 1–7)
