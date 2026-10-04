# Tasks: Navi WhatsApp Bot

## Phase 1 — Database & Infrastructure

### 1.1 Prisma schema changes

- [x] Add `WhatsappSession` model with fields: `id`, `phoneNumber`, `storeId`, `lastMessageAt`, `createdAt`, `updatedAt`; unique constraint `@@unique([phoneNumber, storeId])`; relation to `Store` and `WhatsappMessage`; `@@map("whatsapp_sessions")`
- [x] Add `WhatsappMessage` model with fields: `id`, `sessionId`, `waMessageId` (nullable, unique), `role` (reuse `AiMessageRole` enum), `content` (`@db.Text`), `createdAt`; indexes on `sessionId` and `waMessageId`; `@@map("whatsapp_messages")`
- [x] Add `whatsappSessions WhatsappSession[]` relation to `Store` model
- [x] Run `prisma migrate dev` and verify migration applies cleanly

### 1.2 Environment variables

- [x] Add to `.env.example` (do NOT add real values to any committed file):
  ```
  WHATSAPP_VERIFY_TOKEN=
  WHATSAPP_ACCESS_TOKEN=
  WHATSAPP_PHONE_NUMBER_ID=
  WHATSAPP_APP_SECRET=
  NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER=   # human-readable, e.g. +54 9 11 1234-5678
  ```

---

## Phase 2 — Feature Module Skeleton

### 2.1 Types — `features/whatsapp-bot/types/whatsapp.types.ts`

- [x] `WhatsappWebhookPayload` — shape of the POST body from Meta
- [x] `IncomingWhatsappMessage` — extracted fields: `from`, `text`, `waMessageId`
- [x] `SendWhatsappMessageParams` — `{ to: string; text: string }`
- [x] `ResolveStoreResult` — `{ storeId: string; ownerId: string; storeName: string; subdomain: string } | null`
- [x] `WhatsappSessionWithMessages` — session + last N messages for prompt history

### 2.2 Constants — `features/whatsapp-bot/constants/whatsapp.constants.ts`

- [x] `SESSION_EXPIRY_MS = 24 * 60 * 60 * 1000`
- [x] `MAX_HISTORY_MESSAGES = 10`
- [x] `WHATSAPP_TEXT_MAX_LENGTH = 4096`
- [x] `ONBOARDING_MESSAGE` — the string asking for a store subdomain
- [x] `QUOTA_EXCEEDED_MESSAGE`
- [x] `STORE_NOT_FOUND_MESSAGE`

---

## Phase 3 — Data Layer

### 3.1 `features/whatsapp-bot/data/get-whatsapp-session.data.ts`

- [x] `getWhatsappSessionData(phoneNumber: string): Promise<WhatsappSession & { store: Store } | null>` — finds the most recent session for that phone number (regardless of `lastMessageAt`), includes the store relation

### 3.2 `features/whatsapp-bot/data/upsert-whatsapp-session.data.ts`

- [x] `upsertWhatsappSessionData({ phoneNumber, storeId }: UpsertSessionInput): Promise<WhatsappSession>` — creates or updates the session; always sets `lastMessageAt = new Date()`

### 3.3 `features/whatsapp-bot/data/get-whatsapp-messages.data.ts`

- [x] `getWhatsappMessagesData(sessionId: string, limit: number): Promise<WhatsappMessage[]>` — returns the last `limit` messages ordered by `createdAt asc`

### 3.4 `features/whatsapp-bot/data/append-whatsapp-message.data.ts`

- [x] `appendWhatsappMessageData(input: AppendWhatsappMessageInput): Promise<WhatsappMessage>` — inserts a new message; `waMessageId` is nullable (only set for inbound USER messages)

### 3.5 `features/whatsapp-bot/data/find-store-by-subdomain.data.ts`

- [x] `findStoreBySubdomainForBotData(subdomain: string): Promise<ResolveStoreResult | null>` — queries `Store` by subdomain, returns `{ storeId, ownerId, storeName, subdomain }` or null

---

## Phase 4 — Services

### 4.1 `features/whatsapp-bot/services/whatsapp-api.service.ts`

- [x] `sendWhatsappMessage({ to, text }: SendWhatsappMessageParams): Promise<void>` — POSTs to `https://graph.facebook.com/v17.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`; truncates `text` to `WHATSAPP_TEXT_MAX_LENGTH` before sending; throws on non-2xx

### 4.2 `features/whatsapp-bot/services/verify-whatsapp-signature.service.ts`

- [x] `verifyWhatsappSignature(rawBody: string, signatureHeader: string | null): boolean` — HMAC-SHA256 of rawBody using `WHATSAPP_APP_SECRET`; compares with the `sha256=` prefixed value from the header using a timing-safe comparison (`crypto.timingSafeEqual`)

### 4.3 `features/whatsapp-bot/services/resolve-store.service.ts`

- [x] `resolveStoreService({ phoneNumber, messageText }: ResolveStoreInput): Promise<ResolveStoreResult | null>`:
  1. Look up existing session for `phoneNumber` via `getWhatsappSessionData`
  2. If found, return `{ storeId, ownerId, storeName, subdomain }` from the session's store
  3. If not found, extract the first token from `messageText` matching `/^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/`
  4. Query `findStoreBySubdomainForBotData` with that token
  5. Return result or null

### 4.4 `features/whatsapp-bot/services/whatsapp-tools.service.ts`

- [x] `buildWhatsappReadTools(storeId: string)` — returns `list_products` and `list_branches` using existing data layer functions; output strips all internal IDs; no `get_stats` tool included

### 4.5 `features/whatsapp-bot/services/build-whatsapp-system-prompt.service.ts`

- [x] `buildWhatsappSystemPromptService({ storeName, storeId }: BuildWhatsappPromptParams): string` — customer-facing persona: Navi como asistente de la tienda X; instructs to respond only about products, prices, stock, and branches; no markdown headers; always Spanish; no mention of internal IDs or tool names

---

## Phase 5 — Webhook Route Handler

### 5.1 `app/api/whatsapp/webhook/route.ts`

- [x] `GET` handler: read `hub.mode`, `hub.verify_token`, `hub.challenge` from search params; return `hub.challenge` as text/plain if token matches, 403 otherwise
- [x] `POST` handler:
  - Read raw body as text for signature verification before any parsing
  - Verify signature via `verifyWhatsappSignature`; return 403 if invalid
  - Return 200 immediately
  - Fire-and-forget: call `processIncomingWhatsappMessage(payload)` without awaiting (use `.catch(e => console.error(...))`)
- [x] `processIncomingWhatsappMessage(payload: WhatsappWebhookPayload): Promise<void>`:
  - Extract messages from `entry[0].changes[0].value.messages`
  - Skip non-text messages (`type !== 'text'`), status updates
  - For each text message: check dedup → resolve store → check quota → load history → call `generateText` → persist messages → send reply

---

## Phase 6 — Dashboard UI

### 6.1 `features/whatsapp-bot/components/whatsapp-connect-card.tsx`

- [x] Client component — only renders when `process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER` is set
- [x] Accepts props: `storeSubdomain: string`, `quotaStatus: QuotaStatus | null`
- [x] Displays the deep link: `https://wa.me/{phone}?text=hola+{subdomain}` (replace spaces with `+`, strip non-digits from phone)
- [x] "Copiar link" button — copies to clipboard, shows brief "¡Copiado!" feedback
- [x] QR code — generate client-side using the `qrcode` library (`import QRCode from 'qrcode'`; render to a `<canvas>` via `useEffect`); add `qrcode` and `@types/qrcode` as dependencies
- [x] Quota counter: "X mensajes restantes este mes" — reuse `QuotaStatus` type from ai-assistant types
- [x] Short explanation copy as described in spec

### 6.2 Wire `WhatsappConnectCard` into store settings

- [x] Identify the correct settings page for a store (check `app/[locale]/(private)/stores/[subdomain]/`)
- [x] Fetch `quotaStatus` for the store owner on the server and pass as prop
- [x] Add `WhatsappConnectCard` below existing settings sections

---

## Phase 7 — Barrel Exports & Cleanup

- [x] `features/whatsapp-bot/components/index.ts` — export `WhatsappConnectCard`
- [x] `features/whatsapp-bot/data/index.ts` — export all data functions
- [x] `features/whatsapp-bot/services/index.ts` — export all services
- [x] `features/whatsapp-bot/types/index.ts` — export all types
- [x] Verify `bun lint` passes with no import-order errors

---

## Phase 8 — Tests

- [x] `__tests__/features/whatsapp-bot/webhook.test.ts`:
  - Signature verification: valid signature → processes; invalid → 403
  - Deduplication: same `waMessageId` sent twice → second call is no-op
  - Store resolution: message with valid subdomain → `resolveStoreService` returns correct store
  - Store resolution: message with unknown subdomain → returns null
  - Onboarding: null store → `sendWhatsappMessage` called with `ONBOARDING_MESSAGE`
  - Quota exceeded: `checkQuotaService` returns `allowed: false` → sends `QUOTA_EXCEEDED_MESSAGE` without calling `generateText`
- [x] `__tests__/features/whatsapp-bot/services.test.ts`:
  - `verifyWhatsappSignature`: correct signature matches, wrong signature returns false
  - `buildWhatsappReadTools`: `list_products` output does not contain `productId`; `list_branches` output does not contain `branchId`
  - `sendWhatsappMessage`: text over 4096 chars is truncated before sending
