# Specification: Navi WhatsApp Bot

## Goal

Extend the Navi AI assistant to WhatsApp so customers of any Lanzate store can query that store's public catalog, branches, and opening hours via chat — without logging in. A single shared WhatsApp Business number managed by Lanzate serves all stores. Store owners activate the bot from their dashboard and share a QR code / deep link; Navi identifies the target store from the conversation context and responds using the same Prisma read tools already powering the in-app assistant. Write tools (create/edit product) are explicitly out of scope — this is a customer-facing, read-only channel.

## User Stories

- As a store customer, I want to ask about a store's products and stock via WhatsApp so I can browse without installing any app or creating an account
- As a store customer, I want to check if a specific product is in stock before going to the store, so I don't make a wasted trip
- As a store customer, I want to ask "¿cuánto sale X?" and get the price immediately without navigating a website
- As a store customer, I want to ask for branch locations and opening hours so I can plan my visit
- As a store customer, I want to ask for product recommendations by use case or budget (e.g. "¿qué tenés para regalo hasta $5000?") so I can get quick suggestions without browsing
- As a store customer whose 24h session expired, I want my next message to automatically resume the same store context so I don't have to identify the store again
- As a store owner, I want to get a WhatsApp QR code and deep link from my dashboard so I can share it on Instagram, print it at the counter, or add it to my storefront
- As a store owner, I want WhatsApp bot usage to count against my AI quota so I understand the cost and can upgrade my plan if needed
- As a store owner, I want customers who arrive via the QR code to land directly in the right store context so they don't have to type the store name manually

## Specific Requirements

### Webhook Route Handler

- Route: `app/api/whatsapp/webhook/route.ts` — exports both `GET` (verification) and `POST` (incoming messages)
- **GET — verification challenge**: Meta sends `hub.mode`, `hub.verify_token`, and `hub.challenge` as query params; return `hub.challenge` as plain text only when `hub.verify_token === process.env.WHATSAPP_VERIFY_TOKEN`; return 403 otherwise
- **POST — incoming messages**: verify the request signature using `X-Hub-Signature-256` header and `process.env.WHATSAPP_APP_SECRET` (HMAC-SHA256 of the raw body); reject with 403 if invalid
- **Always return 200 immediately** after signature verification — Meta retries on any non-2xx; heavy processing runs after the response is sent using Next.js `after()` or a fire-and-forget `.then().catch()` pattern
- Only process `entry[].changes[].value.messages[]` where `type === 'text'`; ignore status updates, reactions, media, and read receipts silently
- Skip duplicate delivery: if a `WhatsappMessage` with the incoming `waMessageId` already exists in the DB, return 200 without processing

### Environment Variables

```
WHATSAPP_VERIFY_TOKEN    — arbitrary secret used only for webhook verification
WHATSAPP_ACCESS_TOKEN    — Meta system user token for sending messages
WHATSAPP_PHONE_NUMBER_ID — the WhatsApp Business phone number ID
WHATSAPP_APP_SECRET      — Meta app secret for webhook signature verification
```

### Prisma Schema — New Models

**`WhatsappSession`**
- `id` (cuid, PK)
- `phoneNumber` String — the customer's full WhatsApp phone number (E.164 format as sent by Meta)
- `storeId` String — FK to Store
- `lastMessageAt` DateTime — updated on every exchange; used for 24h session expiry
- `createdAt`, `updatedAt`
- Unique constraint: `@@unique([phoneNumber, storeId])` — one session per phone/store pair
- Relation: `store Store`, `messages WhatsappMessage[]`
- `@@map("whatsapp_sessions")`

**`WhatsappMessage`**
- `id` (cuid, PK)
- `sessionId` String — FK to WhatsappSession
- `waMessageId` String? `@unique` — WhatsApp-assigned message ID; used for deduplication (only set on inbound messages)
- `role` AiMessageRole (USER | ASSISTANT) — reuse the existing enum
- `content` String `@db.Text`
- `createdAt` DateTime
- Relation: `session WhatsappSession`
- `@@index([sessionId])`, `@@index([waMessageId])`
- `@@map("whatsapp_messages")`

Add `whatsappSessions WhatsappSession[]` relation to the `Store` model.

### Incoming Message Processing Flow

1. Verify signature → 200 immediately
2. Parse `from` (customer phone), `text.body`, `waMessageId` from the webhook payload
3. Deduplicate: query `WhatsappMessage` by `waMessageId`; skip if found
4. **Resolve store**:
   - Look up an active `WhatsappSession` for `phoneNumber` where `lastMessageAt > now - 24h` → use its `storeId`
   - If no active session: parse `text.body` for a subdomain token (first word matching `/^[a-z0-9-]+$/`) → query `Store.findUnique({ where: { subdomain } })`
   - If store still not resolved: send the onboarding message (see below) and return
5. Check store owner's quota via the existing `checkQuotaService` with the store's `ownerId` and `accountType`; if exceeded, send a quota-exceeded message and return
6. **Upsert session**: create or update `WhatsappSession` for `(phoneNumber, storeId)` setting `lastMessageAt = now`
7. Persist inbound `WhatsappMessage` (role: USER, `waMessageId` set)
8. Load last 10 `WhatsappMessage` records for this session ordered by `createdAt asc` as conversation history
9. Call `generateText` (not `streamText` — WhatsApp needs a complete response) with:
   - system prompt from `buildWhatsappSystemPromptService`
   - conversation history
   - read-only WhatsApp tools (see below)
   - `maxSteps: 3`
10. Persist assistant `WhatsappMessage` (role: ASSISTANT, no `waMessageId`)
11. Send the `text` from `generateText` via the WhatsApp API service
12. Increment quota via `trackTokenUsageService`

**Onboarding message** (sent when no store can be resolved):
> "¡Hola! Soy Navi, el asistente de Lanzate 🚀 Para ayudarte necesito saber de qué tienda querés consultar. Escribime el subdominio de la tienda (por ejemplo: *mi-tienda*)."

### WhatsApp API Service — `features/whatsapp-bot/services/whatsapp-api.service.ts`

- Single exported function `sendWhatsappMessage({ to, text }: SendWhatsappMessageParams): Promise<void>`
- POSTs to `https://graph.facebook.com/v17.0/${WHATSAPP_PHONE_NUMBER_ID}/messages` with `Authorization: Bearer ${WHATSAPP_ACCESS_TOKEN}`
- Body: `{ messaging_product: 'whatsapp', to, type: 'text', text: { body: text } }`
- Throws on non-2xx so the caller can `.catch()` and log without crashing the webhook handler
- Truncates `text` to 4096 characters (WhatsApp text message limit) before sending

### WhatsApp Read Tools — `features/whatsapp-bot/services/whatsapp-tools.service.ts`

Builds a **customer-safe** set of read-only tools. Uses the same data layer functions as the in-app tools but strips internal IDs from output.

- `list_products`: same `listProductsForAiData` call + `name_filter` support; output lines omit `productId` (customer has no use for it); format: `1. Nombre [categoría] — $precio — stock: N unidades`
- `list_branches`: same `listBranchesForAiData` call; output includes name, address, isMain marker; no `branchId` exposed
- No `get_stats` tool — revenue and order data are private to the store owner
- No write tools (`create_product`, `edit_product`)

Factory function signature: `buildWhatsappReadTools(storeId: string)` — same closure pattern as the in-app tools.

### System Prompt — `features/whatsapp-bot/services/build-whatsapp-system-prompt.service.ts`

Separate from `buildSystemPromptService` because:
- Persona is customer-facing ("asistente de la tienda X"), not admin-facing
- No mention of productId, stats, or write operations
- Explicitly instructs the model to respond only with what a store customer would need: products, prices, stock, and branch info
- Always responds in Spanish (WhatsApp bot is es-only for V1)
- Ends messages with plain text — no markdown headers or bullet symbols that look bad in WhatsApp

### Quota Enforcement

- WhatsApp messages count against the store **owner's** `AiUsage` quota (same `userId = store.ownerId`, same `periodStart` = first day of current UTC month)
- Limits are the same as in-app: FREE = 20/month, PRO = 100/month, ENTERPRISE = 1000/month — WhatsApp and in-app share the same quota pool
- If quota exceeded, send: "Lo sentimos, esta tienda alcanzó el límite de consultas del mes. El dueño puede actualizar su plan en Lanzate para continuar."
- Reuse `checkQuotaService` and `trackTokenUsageService` from `features/ai-assistant/services/` without modification

### Session Expiry

- A session is "active" when `lastMessageAt > now - 24 hours`; expired sessions are NOT deleted — they remain in the DB for history
- When a customer messages after 24h of inactivity, `lastMessageAt` for the existing session is updated and the 10-message history window is loaded as before; the conversation continues naturally without requiring re-identification of the store (since the session record still holds `storeId`)
- Store re-identification (the onboarding message) is only sent when **no session record at all** exists for the phone number across any store

### Dashboard UI — WhatsApp Connect Card

- New component: `features/whatsapp-bot/components/whatsapp-connect-card.tsx`
- Rendered inside the store settings page (`app/[locale]/(private)/stores/[subdomain]/settings/` or similar) as a new section
- Shows:
  - The WhatsApp deep link: `https://wa.me/${WHATSAPP_PHONE_NUMBER_ID_CLEAN}?text=hola+{subdomain}` (rendered as a copyable URL and a "Compartir" button)
  - A QR code image generated client-side using the `qrcode` npm package (already a web standard; add as a dev dependency if not present)
  - A short explanation: "Compartí este QR o link para que tus clientes puedan consultarte por WhatsApp. Cada mensaje usa tu cuota mensual de Navi."
  - Quota remaining counter (same `QuotaStatus` fetch as the in-app panel)
- This card is only visible when `NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER` is set in the environment (so it can be hidden in environments without WhatsApp configured)

### Feature Module Structure

```
features/whatsapp-bot/
├── components/
│   ├── whatsapp-connect-card.tsx
│   └── index.ts
├── data/
│   ├── get-whatsapp-session.data.ts       — find active session by phoneNumber
│   ├── upsert-whatsapp-session.data.ts    — create or update session + lastMessageAt
│   └── get-whatsapp-messages.data.ts      — last N messages for a session
├── services/
│   ├── whatsapp-api.service.ts            — send message via Meta API
│   ├── whatsapp-tools.service.ts          — buildWhatsappReadTools(storeId)
│   └── build-whatsapp-system-prompt.service.ts
├── types/
│   └── whatsapp.types.ts
└── constants/
    └── whatsapp.constants.ts              — SESSION_EXPIRY_MS, MAX_HISTORY, etc.

app/api/whatsapp/webhook/
└── route.ts                               — GET verification + POST handler
```

### i18n

- No new `messages/es.json` or `messages/en.json` keys required — the webhook is a server-side API handler and the WhatsApp messages are plain strings assembled in the service layer, not translated via next-intl
- The dashboard connect card may use a few keys under `whatsappBot.*` if it displays translated UI text

## Configuración Inicial — Meta / WhatsApp Cloud API

Esta sección describe lo que hay que conseguir y configurar **antes** de que el webhook funcione en producción. El implementer no crea ninguna de estas cuentas — solo consume las credenciales que el operador proporcione.

### Cuentas y accesos necesarios

| Recurso | Dónde conseguirlo | Notas |
|---|---|---|
| Cuenta Meta for Developers | developers.facebook.com | Requiere cuenta de Facebook personal |
| WhatsApp Business Account (WABA) | Meta Business Suite → Configuración → Cuentas de WhatsApp | Puede ser la cuenta de Lanzate directamente |
| Número de teléfono registrado | Dentro del WABA → agregar número | El número real que los clientes van a ver y escribir |
| `WHATSAPP_PHONE_NUMBER_ID` | Meta for Developers → App → WhatsApp → Configuración del API | ID numérico del número registrado |
| `WHATSAPP_ACCESS_TOKEN` | Meta for Developers → App → WhatsApp → Configuración del API (token temporal) o System User permanente | El token temporal vence en 24h — para producción configurar un System User |
| `WHATSAPP_APP_SECRET` | Meta for Developers → App → Configuración básica → Secreto de la app | Usado para verificar la firma del webhook |
| `WHATSAPP_VERIFY_TOKEN` | Lo define Lanzate — cualquier string secreto | Se ingresa también en el panel de Meta al registrar el webhook |

### Pasos de configuración del webhook en Meta

1. Desplegá el app en producción (el endpoint `GET /api/whatsapp/webhook` debe ser accesible públicamente con HTTPS)
2. En Meta for Developers → App → WhatsApp → Configuración → Webhooks: ingresá la URL (`https://tudominio.com/api/whatsapp/webhook`) y el `VERIFY_TOKEN`
3. Suscribite a los eventos `messages` del webhook (no a todos — solo `messages`)
4. Verificá la conexión con el botón "Verificar y guardar"

### Token de producción (System User)

El token temporal expira en 24h y no sirve para producción. El proceso correcto:
1. Meta Business Suite → Configuración → Usuarios del sistema → Crear usuario del sistema (rol Admin)
2. Asignar el activo de WhatsApp al usuario del sistema
3. Generar token permanente para ese usuario del sistema
4. Usar ese token como `WHATSAPP_ACCESS_TOKEN` en las variables de entorno

### Costos

- WhatsApp Cloud API: **gratis hasta 1000 conversaciones/mes por número de negocio** (una "conversación" = ventana de 24h de intercambio)
- Por encima de ese límite: pricing variable por país (Argentina ≈ USD 0.05–0.08 por conversación)
- Los mensajes de plantilla (template/HSM) tienen costo adicional — no están en el scope de V1

---

## Existing Code to Leverage

**`features/ai-assistant/services/ai-tools.service.ts`**
- `buildReadTools(storeId)` data layer calls (`listProductsForAiData`, `listBranchesForAiData`, `getStatsForAiData`) are reused directly in `buildWhatsappReadTools`; only the output formatting differs (no productIds, no stats)

**`features/ai-assistant/services/build-system-prompt.service.ts`**
- Persona structure and tool restriction rules are the template; `buildWhatsappSystemPromptService` follows the same pattern but with a customer-facing persona and simpler restrictions

**`features/ai-assistant/services/check-quota.service.ts` + `track-token-usage.service.ts`**
- Called with `userId = store.ownerId` — zero changes needed

**`app/api/ai/chat/route.ts`**
- Reference for authentication pattern, `generateText` / `streamText` call structure, and `onFinish` callback for persisting the assistant message

**`prisma/schema.prisma` — `AiMessageRole` enum**
- Reused as-is for `WhatsappMessage.role` (USER | ASSISTANT)

**`features/global/utils/fire-log.ts`**
- Pattern for fire-and-forget async calls without blocking the webhook response

## Plan de Pruebas Post-Implementación

Una vez que el implementer termine, verificar los siguientes escenarios antes de dar la feature por lista.

### 1. Configuración y conectividad

- [ ] La variable `WHATSAPP_VERIFY_TOKEN` está seteada en el entorno de producción
- [ ] `GET /api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=TU_TOKEN&hub.challenge=test123` devuelve `test123` en texto plano
- [ ] `GET /api/whatsapp/webhook?hub.verify_token=token_incorrecto` devuelve 403
- [ ] En el panel de Meta, el webhook figura como verificado y suscrito al evento `messages`

### 2. Verificación de firma (seguridad)

- [ ] Un POST al webhook con `X-Hub-Signature-256` inválido o ausente devuelve 403 sin procesar nada
- [ ] Un POST con la firma correcta devuelve 200 inmediatamente (antes de procesar el mensaje)

### 3. Resolución de tienda — primera vez

- [ ] Cliente envía "hola mi-tienda" (subdominio válido) → el bot responde con un saludo en el contexto de esa tienda
- [ ] Cliente envía texto aleatorio sin subdominio → recibe el mensaje de onboarding pidiendo el subdominio
- [ ] Cliente envía un subdominio que no existe → recibe mensaje de error amigable y nueva solicitud de subdominio

### 4. Sesión y contexto

- [ ] Cliente envía dos mensajes seguidos (sin pasar 24h) → el segundo mensaje no requiere re-identificar la tienda
- [ ] Simulando `lastMessageAt` hace más de 24h: el cliente vuelve a escribir → el bot recuerda la tienda (reutiliza el registro de sesión existente) y no pide el subdominio nuevamente
- [ ] Dos clientes diferentes (phone numbers distintos) consultando la misma tienda → sesiones completamente independientes, sin mezcla de historial
- [ ] Un cliente consulta tienda A, luego tienda B (después de 24h) → contexto cambia correctamente, historial separado

### 5. Herramientas de lectura

- [ ] "¿Qué productos tienen?" → el bot llama `list_products` y devuelve la lista sin productIds ni IDs internos
- [ ] "¿Tienen [producto específico] en stock?" → el bot usa `name_filter` y responde con stock real
- [ ] "¿Cuánto sale [producto]?" → respuesta con precio real del catálogo
- [ ] "¿Dónde están ubicados?" o "¿Qué sucursales tienen?" → el bot llama `list_branches` con nombre y dirección, sin branchIds
- [ ] Pregunta sobre stats o ventas → el bot responde que no tiene acceso a esa información (no tiene `get_stats` tool)

### 6. Deduplicación

- [ ] Enviar el mismo payload de webhook dos veces (mismo `waMessageId`) → el segundo no genera respuesta ni inserta mensaje duplicado en DB

### 7. Quota

- [ ] Con quota FREE (20 mensajes), al llegar al límite el bot envía el mensaje de quota-exhausted
- [ ] El contador de `AiUsage` del dueño de la tienda se incrementa por cada mensaje de WhatsApp
- [ ] El quota es compartido con el panel in-app: si el dueño usó 15 mensajes in-app y el límite es 20, el bot de WhatsApp tiene 5 disponibles

### 8. Dashboard — Connect Card

- [ ] La sección de WhatsApp aparece en la configuración de la tienda
- [ ] El link generado tiene el formato correcto: `https://wa.me/NUMERO?text=hola+subdominio`
- [ ] Al hacer click en "Copiar link", el clipboard recibe la URL correcta
- [ ] El QR code apunta a ese mismo link y es escaneable con la cámara del celular
- [ ] El contador de quota restante muestra el valor correcto

### 9. Envío de mensaje

- [ ] La respuesta del bot llega al número del cliente en WhatsApp (prueba real con número de test en Meta)
- [ ] Respuestas largas son truncadas a 4096 caracteres sin cortar palabras a la mitad (si aplica)
- [ ] El texto no tiene markdown visible (`**negrita**`, `##`) — WhatsApp no renderiza markdown estándar

### 10. Casos borde

- [ ] Mensaje de WhatsApp con media (imagen, audio) → el bot ignora el mensaje silenciosamente (devuelve 200 sin responder)
- [ ] Payload de webhook con `type === 'status'` (delivery receipt) → ignorado sin procesar
- [ ] Tienda sin productos cargados → el bot responde "Esta tienda no tiene productos activos cargados" en lugar de un error

---

## Out of Scope

- Store admin access via WhatsApp (auth over WhatsApp is out of scope for V1; admins use the in-app panel)
- Write tools over WhatsApp (`create_product`, `edit_product`) — dangerous without authentication
- Per-store WhatsApp numbers — the shared Lanzate number is the only supported mode
- `get_stats` tool for WhatsApp — revenue data is private and admin-only
- Message templates (HSM) for re-engaging users after the 24h window — free-form replies only in V1
- Media messages (images, documents, audio) — text only in V1
- Multi-language support — Spanish only in V1
- WhatsApp message history viewer in the dashboard — the `WhatsappMessage` records exist in the DB but no UI is built to display them
- Opt-out / block list management — deferred until abuse patterns emerge
- Per-phone rate limiting — Meta's own limits apply; Lanzate relies on per-store quota only for V1
