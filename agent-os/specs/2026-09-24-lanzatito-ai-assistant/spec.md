# Specification: Lanzatito AI Assistant

## Goal

Add an in-app AI assistant named Lanzatito — a rocket mascot with an animated single-eye SVG — available on all authenticated admin pages, providing streaming chat with Prisma read/write tools and per-plan message quotas. The feature is built in three sequential phases: backend streaming endpoint (Phase 1), floating panel UI with animated mascot (Phase 2), and write tools with product-card confirmation inside the panel (Phase 3).

## User Stories

- As a store admin, I want to ask Lanzatito about my products, branches, and sales stats in natural language so that I can get quick insights without navigating multiple pages
- As a store admin, I want to create a product from chat by describing it so that I can manage inventory without leaving the conversation
- As a store admin, I want to see how many messages I have left this month so that I can manage my plan's quota

## Specific Requirements

**New Feature Module**
- Create `features/ai-assistant/` as the single home for all AI assistant code
- Sub-directories follow the project convention: `actions/`, `components/`, `data/`, `services/`, `types/`, `constants/`, `hooks/`
- Streaming chat handled by a Route Handler at `app/api/ai/chat/route.ts` (Route Handlers are required for streaming — server actions cannot stream)
- Non-streaming operations (load history, quota check, create product) use standard server actions wrapped with `actionWrapper`
- All new i18n strings added to `messages/es.json` and `messages/en.json` under the `aiAssistant` namespace key

**Prisma Models: AiConversation and AiMessage**
- `AiConversation`: fields `id` (cuid), `userId`, `storeId`, `closedAt` (nullable DateTime — set when conversation is considered inactive), `createdAt`, `updatedAt`; relations to User, Store, and AiMessage
- `AiMessage`: fields `id` (cuid), `conversationId`, `role` (enum: `USER | ASSISTANT | TOOL`), `content` (Text), `imageUrls` (String array — Supabase URL references only, no new binary storage), `createdAt`; relation to AiConversation
- Both models use `@@map` snake_case table names (`ai_conversations`, `ai_messages`) following the existing Prisma convention
- Add `aiConversations AiConversation[]` relation to the User model and to the Store model
- `AiMessage` is append-only; messages are never individually deleted — only full conversations are evicted

**Quota Enforcement via AiUsage**
- The existing `AiUsage` model already tracks `callsUsed` and `tokensUsed` per `userId` per `periodStart`; reuse it without schema changes
- `periodStart` is always the first day of the current UTC month (timestamp at midnight)
- `callsUsed` is the message count quota; increment by 1 for each user turn sent to the model
- Quota limits by plan: `FREE` = 20 messages/month, `PRO` = 100 messages/month, `ENTERPRISE` = 1000 messages/month
- Quota check happens before calling `streamText`; if exceeded, return a 429 response with a structured error the client can display as a quota-exhausted state
- `tokensUsed` is incremented from the model's response usage metadata for internal cost monitoring only; never surfaced to the user as a limit

**Phase 1 — Streaming Chat Route Handler**
- Route: `POST /api/ai/chat` — accepts `{ conversationId?: string; message: string; storeId: string }` in the request body
- Authenticate the request using the existing Supabase Auth session (same pattern as other API routes under `app/api/`)
- Resolve the active store from `storeId` parameter — never ask the user to specify the store in chat
- Inject a system prompt that includes: active store name, store ID, active locale (es/en), and a persona description for Lanzatito; locale drives the language of AI responses
- Load conversation history: fetch the last 10–15 messages from `AiMessage` for the conversation and pass them as the `messages` array to `streamText`
- Enforce soft cap: if `AiMessage` count for the conversation reaches 100, reject new messages with a structured error telling the user to start a new conversation
- Persist user message to `AiMessage` before calling the model; persist assistant response to `AiMessage` after stream completes (via `onFinish` callback from the Vercel AI SDK)
- Use `@ai-sdk/google` (already installed) as the model provider; model selection configurable via an environment variable `AI_MODEL_ID`

**Phase 1 — AI Read Tools**
- `list_products`: returns active products (name, price, stock, category) for the current store using a dedicated data function; no pagination — returns up to 50 records
- `list_branches`: returns branches (name, address, active status) for the current store
- `get_stats`: returns revenue last 30 days, total order count, top 3–5 products by sales volume, and percentage change vs the equivalent prior period; query uses existing sales/order Prisma models
- Each tool definition follows the Vercel AI SDK v4 `tool()` helper with a Zod schema for parameters and an `execute` function that calls the appropriate data layer function
- Tool calls trigger the "Buscando" mascot state on the client

**Conversation Retention and Eviction**
- A conversation becomes eligible for eviction when `updatedAt` has not changed for more than N days: FREE = 7 days, PRO = 30 days, ENTERPRISE = 90 days
- Eviction removes entire conversations (all messages) via FIFO order — never cuts mid-conversation
- Eviction runs as a periodic background job (a Next.js cron route or an external cron hitting a protected internal endpoint); exact scheduling mechanism is an implementation decision
- Quota resets monthly; `AiUsage` records are not deleted — the service always looks up or upserts the record for the current month's `periodStart`

**Phase 2 — Floating Panel UI**
- A client component `AiAssistantPanel` is rendered in the private layout (same level as `NotificationBell`) so it is present on all authenticated admin pages
- Panel anchor: fixed position, bottom-right corner, above the bottom navigation on mobile; z-index must not conflict with modals/drawers (reference the z-index layering already used by `notification-bell`)
- Open/closed state persisted in `localStorage` under the key `lanzatito_panel_open`; read on mount via `useLayoutEffect` to avoid flicker
- Panel has three views: chat thread (messages + input), quota-exhausted notice, and new-conversation prompt when the 100-message soft cap is hit
- Quota remaining displayed as a counter string (e.g., "12 mensajes restantes este mes") above the input — all text via next-intl message keys
- Input is a `<textarea>` that submits on Enter (without Shift); Shift+Enter inserts a newline
- Streaming response displayed incrementally using the Vercel AI SDK client `useChat` hook or manual `ReadableStream` consumption

**Phase 2 — Lanzatito Mascot SVG**
- The mascot is a static SVG rocket silhouette: orange/red outline body, white fill, orange fins, orange flame — these paths never change between states
- The four animated states are: `pensando` (thinking), `buscando` (searching), `error`, `listo` (done)
- Only three elements animate between states using Framer Motion `animate` prop on SVG attributes: iris ring color (`stroke`/`fill`), brow line angle (`rotate` transform), mouth curve direction
- Additive overlays animate in/out via `AnimatePresence` + `opacity` + `y` translate: three blue dots for `pensando`, magnifying glass icon for `buscando`, two sparkle stars for `listo`, red flame recolor for `error`
- State is driven by a `MascotState` type (`'pensando' | 'buscando' | 'error' | 'listo'`) controlled by the parent panel component based on streaming status
- A Lucide rocket icon placeholder is acceptable for Phase 1 work so the backend is not blocked on mascot art; the final SVG targets Phase 2 completion
- Color values per state: `pensando` iris = `#60BFFF` (light blue), `buscando` iris = `#3A9FE0` (deeper blue), `error` iris = `#FF6B7A` (red/pink) + flame recolored to `#FF4444`, `listo` iris = `#4ADE80` (green)

**Phase 3 — AI Write Tools**
- `create_product` tool: required parameters = `name` (string), `price` (number), `stock` (integer); optional = `category` (string), `description` (string); calls the existing product creation service or data layer rather than duplicating logic
- `edit_product` tool: required = `productId` (string); optional = any of the create fields; fetches existing product first, merges changes, persists via update
- Write tools require the same store authorization check as the read tools — the tool's `execute` function verifies the product belongs to the active store
- After a successful write tool, the assistant message includes a structured artifact marker that the panel UI uses to render a confirmation card
- The confirmation card rendered inside the panel is the real `ProductCard` component (`features/products/components/product-card.tsx`), animated into view with a Framer Motion `initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}` entry; it appears inline in the chat thread below the assistant's text response
- `revalidatePath` is called for the products list route after a successful write so the product list page reflects changes immediately

## Visual Design

**`planning/visuals/lanzatito_ojo_unico.png`**
- The mascot sheet shows four side-by-side rocket figures, each labeled below with state name and subtitle
- Body and fin silhouette: identical flat-illustration style across all four states — orange outline, white interior fill, symmetric triangular fins, tapered nose cone
- **Pensando**: light-blue iris ring, pupil centered, flat brow arc, short neutral dash mouth, three ascending blue dots floating upper-left (smallest at bottom, largest at top)
- **Buscando**: slightly deeper/darker blue iris ring, pupil shifted downward (lower gaze), small dot detail below eye on body, magnifying glass icon floated to the right of the body
- **Error**: red/pink iris ring with darker red pupil, brow lines angled inward-downward (frustrated frown brow), mouth curves downward, flame thruster changes from orange to red-orange
- **Listo**: bright green iris ring with green pupil, brow arcs upward (happy), mouth curves upward (smile), two four-pointed sparkle/star shapes appear on left and right sides of the body
- The eye is the primary expressive element: a large circle, centered on the rocket body, containing iris ring + dark pupil dot + small white highlight spot; all animation targets this element
- Additive overlays (dots, magnifying glass, sparkle stars) are separate SVG/Lucide elements layered on top — they animate in/out independently of the base rocket SVG

## Existing Code to Leverage

**`features/global/components/notification-bell/notification-bell.tsx`**
- Pattern for a floating persistent UI element embedded in the private layout header area
- Shows how to use Popover (desktop) and Drawer (mobile) from shadcn/ui for responsive panel behavior
- Demonstrates z-index layering and trigger button placement to replicate for the AI panel anchor button

**`features/global/components/gooey-sidebar/gooey-sidebar.tsx`**
- Uses `AnimatePresence` and `motion` from Framer Motion for panel open/close transitions
- Demonstrates `gooeySidebarContainerVariants` / `gooeySidebarContentVariants` pattern — use as a reference for defining Framer Motion variants for the chat panel slide-in/out animation
- Shows how to handle controlled vs. uncontrolled open state in a panel component

**`features/layout/providers/private-header-provider.tsx`**
- Shows `useLayoutEffect` pattern for reading persisted state (scroll position) on mount without flicker — adapt this for reading `localStorage` key `lanzatito_panel_open` on mount
- Demonstrates exposing panel/UI state via React context so child components can react to it

**`features/products/components/product-card.tsx`**
- The actual `ProductCard` component to render inside the chat as the Phase 3 write-tool confirmation artifact
- Already handles image crop, price formatting via `formatCurrency`, and variant price derivation — reuse directly without modification
- Wrap it in a `motion.div` with entry animation rather than modifying the component itself

**`features/global/utils/action-wrapper.ts`**
- All server actions in `features/ai-assistant/actions/` must use `actionWrapper` for consistent error handling (quota check action, load history action, Phase 3 product creation action)
- The streaming Route Handler does NOT use `actionWrapper` (it returns a `Response` directly); error handling there is manual try/catch returning structured JSON error responses

## Out of Scope

- WhatsApp channel integration (Phase 4 — gets its own dedicated spec)
- Public storefront access — Lanzatito is admin-only and must not appear on public store pages
- Video or binary file uploads in chat — `imageUrls` in `AiMessage` stores existing Supabase URL strings only
- Token-based quota UX — `tokensUsed` is tracked in `AiUsage` for internal cost monitoring and is never shown to users as a limit or quota counter
- Token hard-limit enforcement — deferred to a future iteration if abuse is detected
- Product list page animation when a product is created via chat — the confirmation card animates inside the panel only; the product list page reflects the new item after navigation/refresh
- Any mascot art or SVG blocking Phase 1 backend work — a Lucide `<Rocket>` placeholder icon is explicitly acceptable during Phase 1
- Employee, order, or branch write tools — only product create/edit is in scope for Phase 3
- Multi-store switching within the chat — store context is always the currently active store from the existing store provider, never user-selectable in chat
