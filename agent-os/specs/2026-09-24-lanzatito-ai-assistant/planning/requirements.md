# Spec Requirements: Lanzatito AI Assistant

## Initial Description

Asistente IA "Lanzatito" — mascota cohete en-app con chat, tools Prisma y quota por plan.

- Fase 1: backend IA con streamText + tools de lectura (productos, sucursales, stats)
- Fase 2: UI panel flotante cohete con estados animados Framer Motion
- Fase 3: tools de escritura (crear/editar productos desde el chat con animación de cards reales)
- Vercel AI SDK v4 ya instalado en el proyecto

## Requirements Discussion

### First Round Questions

**Q1:** How should the quota work — by message count or token count — and what are the limits per plan?
**Answer:** Enforce by message count for UX clarity (e.g., "tenés 12 mensajes este mes"). Still track tokens in AiUsage for internal cost monitoring, but tokens are never surfaced as a quota limit to users. Limits: FREE = 20 messages/month, PRO = 100 messages/month, ENTERPRISE = 1000 messages/month (high cap, not truly unlimited, to prevent abuse). If users abuse with giant prompts, a secondary token hard-limit can be added later as a separate concern — it must not be coupled to UX now.

**Q2:** How should conversation history be handled — what gets sent to the model and what gets persisted?
**Answer:** Persisted in Prisma using AiConversation + AiMessage models. Context sent to the model is the last N turns (e.g., 10–15 turns) for ALL plans — this is Lanzate's operational cost, not a plan differentiator. DB retention varies by plan: FREE gets shorter retention, PRO gets longer, ENTERPRISE keeps everything. Eviction policy is FIFO by full closed conversation (no activity for X days) — individual messages within a conversation are NEVER cut mid-conversation. Images: AiMessage references existing Supabase URLs only, no new binary storage needed. A soft cap of max_messages_per_conversation (e.g., 100 messages) should be enforced to prevent unbounded growth in never-closed conversations.

**Q3:** What store context should be injected into the AI, and which stats should be exposed?
**Answer:** Always inject the currently active store from the existing store context/provider — the user never specifies the store in chat, it is resolved automatically. Phase 1 get_stats metrics: revenue last 30 days, total order count, top 3–5 products by sales, and percentage change vs the previous period (if that data is already available in the dashboard).

**Q4:** Where in the UI should the chat panel live and should it remember its open/closed state?
**Answer:** Available on all authenticated admin pages, following the same placement pattern as the notification-bell component. Open/closed state persisted in localStorage.

**Q5:** What are the mascot design states and animation approach?
**Answer:** Visual reference image provided at `planning/visuals/lanzatito_ojo_unico.png`. The mascot is a rocket with a single large circular eye (iris + pupil + highlight). Four states: Pensando (Thinking) — blue eye, blue dots floating above, neutral brow/mouth; Buscando (Searching) — blue eye slightly different shade, looking downward, magnifying glass icon; Error — red/pink eye, sad brow, sad mouth, red flame; Listo (Done) — green eye, happy brow, smile, sparkle stars. Body and fins stay fixed across all states. Only the eye color, brow expression, and mouth animate. Animation approach: same pattern as `features/tech/components/ai-assistant-widget.tsx` in https://github.com/ArturoGabrielRamirez/portfoland — interpolate eye color with Framer Motion, no complex geometry redraws per state. A Lucide icon placeholder is acceptable for Phase 1 backend work so mascot art is not a blocker.

**Q6:** What language should the AI respond in and how are UI labels handled?
**Answer:** Follows the app's active locale (es/en) using the existing next-intl i18n system. All fixed UI labels in the panel go through next-intl message keys — nothing hardcoded. The AI's free-text responses will naturally follow the system prompt locale, so they match without extra work.

**Q7:** For Phase 3 write tools, what are the minimum required fields and where does the confirmation animation appear?
**Answer:** Minimum fields to create a product from chat: name, price, stock. Category and description are optional. The confirmation animation renders inside the chat panel — not animating the product list behind the panel. A real product card component animates into view inside the chat as the confirmation artifact. A future bonus iteration can add product list animation as a separate enhancement.

**Q8:** Should all three phases be spec'd together or separately, and what is explicitly out of scope?
**Answer:** Spec all three phases together in one spec, with Phase 3 tasks clearly separated. Phase 4 (WhatsApp channel) is explicitly OUT OF SCOPE for this spec — it gets its own dedicated spec later.

### Existing Code to Reference

**Similar Features Identified:**
- Feature: notification-bell — Path: `features/global/components/notification-bell/` — Pattern for floating persistent UI element placement and z-index layering across all admin pages
- Feature: gooey-sidebar — Path: `features/global/components/gooey-sidebar/` — Animation and structural reference for panel open/close transitions with Framer Motion
- Feature: product-card — Path: `features/products/components/product-card.tsx` — The actual component to animate into view inside chat for Phase 3 write confirmation
- Feature: private-header-provider — Path: `features/layout/providers/private-header-provider.tsx` — Pattern for panel state management (open/closed persistence) to reference for localStorage integration
- External reference: `features/tech/components/ai-assistant-widget.tsx` in https://github.com/ArturoGabrielRamirez/portfoland — Framer Motion eye-color interpolation animation pattern for Lanzatito states

### Follow-up Questions

No follow-up questions were needed.

## Visual Assets

### Files Provided:
- `lanzatito_ojo_unico.png`: Four-state mascot reference sheet showing Lanzatito in all animation states with Spanish labels

### Visual Insights:
- The mascot is a simple, flat-illustration rocket silhouette with an orange/red body outline, white body fill, orange fins, and an orange flame thruster
- The single large circular eye is the primary expressive element — it sits center-body and contains a colored iris ring, a dark pupil dot, and a small white highlight spot
- **Pensando (Thinking):** Eye is blue with a teal/blue iris ring. A diagonal arc of three ascending blue dots floats above and to the upper-left. Brow line is flat/neutral; mouth is a short neutral dash. Label: "Esperando respuesta de la IA"
- **Buscando (Searching):** Eye is a slightly deeper/darker blue iris ring. The eye appears to gaze downward (pupil positioned lower). A magnifying glass icon appears to the right of the body. A small dot appears below the eye on the body (detail variation). Label: "Consultando datos de la tienda"
- **Error:** Eye is a red/pink iris ring, pupil is a darker red. Brow line is angled downward toward center (sad/frustrated expression). Mouth curves downward (frown). The flame thruster turns red/orange-red instead of the normal orange. Label: "Algo salió mal"
- **Listo (Done):** Eye is a bright green iris ring with a green pupil. Brow line curves upward (happy). Mouth curves upward (smile). Two four-pointed sparkle stars appear on either side of the body. Label: "Acción completada"
- **Fidelity level:** High-fidelity illustration — this is the target design, not a wireframe. Body shape, proportions, and color palette are final references
- **Animation strategy conclusion:** Only the iris ring color, pupil color, brow angle, and mouth curve need to animate between states. The body, fins, flame shape, and overall silhouette remain static SVG paths. Floating dots, magnifying glass, and sparkle stars are additive overlays that animate in/out (opacity + translate) rather than morphing existing geometry

## Requirements Summary

### Functional Requirements

**Phase 1 — AI Backend:**
- Streaming chat endpoint using Vercel AI SDK v4 `streamText`
- AI read tools via Prisma: list products, list branches, get stats (revenue last 30 days, total order count, top 3–5 products by sales, % change vs previous period)
- Store context automatically injected from active store provider — never user-specified
- System prompt locale follows app's active locale (es/en)
- Message-based quota enforcement per plan: FREE = 20/month, PRO = 100/month, ENTERPRISE = 1000/month
- Token usage tracked in AiUsage model for cost monitoring (not exposed to user as quota)
- AiConversation and AiMessage Prisma models for persistence
- Last N turns (10–15) sent as context to model for all plans
- Soft cap of ~100 messages per conversation to prevent unbounded growth
- DB retention varies by plan (FREE < PRO < ENTERPRISE); eviction is FIFO by full closed conversation, never mid-conversation cuts

**Phase 2 — Floating UI Panel:**
- Floating panel available on all authenticated admin pages (same positioning pattern as notification-bell)
- Open/closed state persisted in localStorage
- Lanzatito mascot rendered as animated SVG with four states: Pensando, Buscando, Error, Listo
- Eye iris color, brow, and mouth interpolate with Framer Motion between states
- Floating dots, magnifying glass, and sparkle overlays animate in/out per state
- Body, fins, and flame silhouette remain static across all states
- All UI labels (quota display, button text, placeholders) go through next-intl message keys
- Quota remaining displayed to user as message count (e.g., "12 mensajes restantes este mes")
- Lucide placeholder icon acceptable for Phase 1; final SVG mascot targets Phase 2

**Phase 3 — Write Tools:**
- AI write tools: create product (minimum fields: name, price, stock; optional: category, description), edit product
- Confirmation artifact rendered inside the chat panel — not behind/outside the panel
- Real product-card component animates into view inside chat on successful creation/edit
- Future product-list animation is explicitly deferred as a bonus iteration

### Reusability Opportunities
- `features/global/components/notification-bell/` — floating element placement pattern to replicate for panel anchor point
- `features/global/components/gooey-sidebar/` — Framer Motion panel open/close animation pattern
- `features/products/components/product-card.tsx` — reused directly inside chat as Phase 3 confirmation card
- `features/layout/providers/private-header-provider.tsx` — localStorage state management pattern
- External animation reference: portfoland repo `ai-assistant-widget.tsx` for Framer Motion eye interpolation approach

### Scope Boundaries

**In Scope:**
- Phase 1: streaming backend, read tools (products/branches/stats), quota enforcement, AiUsage/AiConversation/AiMessage models
- Phase 2: floating panel UI, animated Lanzatito mascot with four states, conversation history UI, quota display, i18n labels
- Phase 3: write tools (create/edit product from chat), product-card confirmation animation inside panel
- All three phases documented in a single spec with Phase 3 tasks clearly separated

**Out of Scope:**
- WhatsApp integration (separate dedicated spec — Phase 4)
- Public storefront access (Lanzatito is admin-only)
- Video or binary file uploads in chat
- Token-based quota UX (tokens tracked internally only, never surfaced to user as a limit)
- Token hard-limit enforcement (deferred to a future iteration if needed)
- Product list animation outside the chat panel (deferred bonus)
- Phase 2 final SVG mascot blocking Phase 1 work (Lucide placeholder is acceptable)

### Technical Considerations
- Vercel AI SDK v4 already installed — use `streamText` with tool definitions
- Prisma ORM already in use — new models: AiConversation, AiMessage, AiUsage
- Framer Motion already in use — eye color interpolation via `animate` prop on SVG fill/stroke attributes
- next-intl already in use — all new UI strings added to `messages/es.json` and `messages/en.json`
- Feature directory: `features/ai-assistant/` (new feature module)
- Store context resolved from existing store provider, no new context needed
- Images in AiMessage stored as Supabase URL references only — no new binary storage
- Conversation closure detection: no activity for X days triggers FIFO eviction eligibility (exact X days to be defined per plan during spec writing)
- max_messages_per_conversation soft cap (~100) applied at message creation time
- Quota resets monthly; counter tracked in AiUsage aggregate or dedicated quota model (to be decided during spec writing)
