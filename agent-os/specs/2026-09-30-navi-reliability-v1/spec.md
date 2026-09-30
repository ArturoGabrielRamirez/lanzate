# Specification: Navi Reliability v1

## Goal

Prevent Navi from losing coherence in long conversations or multi-task turns by controlling tool output size, improving multi-task prompt adherence, adding auto-summarization for long histories, and guiding the model to clearly report and offer retry on tool failures.

## User Stories

- As a store owner, I want Navi to stay coherent across a long conversation so that my instructions are still followed after many exchanges.
- As a store owner, I want Navi to complete all tasks I request in a single message and clearly report any failures so that I never lose work silently.

## Specific Requirements

**FR-1: Tool Output Size Control**
- In `features/ai-assistant/services/ai-tools.service.ts`, inside the `list_products` tool `execute` function, cap the rendered output at 20 items when `name_filter` is NOT set
- When the list is truncated, append a final line: `...y X productos más no se muestran. Usá name_filter para buscar uno específico.` where X is `filtered.length - 20`
- When `name_filter` IS set, return all matching items regardless of count — completeness is required for disambiguation
- Other tools (`list_branches`, `get_stats`) return bounded outputs and do not need a cap
- The data function `listProductsForAiData` keeps `take: 50` unchanged — the cap lives only in the tool service layer

**FR-2: Multi-Task Prompting Improvement**
- In `features/ai-assistant/services/build-system-prompt.service.ts`, in the existing "Tareas múltiples en un mismo turno" section (after the existing create-create example), add one additional few-shot example covering a mixed edit+create sequence
- Example scenario: "editá el producto A y creá el producto B" — show the model calling edit_product for A (with the name_filter lookup step first), showing its result, then calling create_product for B, showing its result, then summarizing both
- Do NOT add per-step user confirmation — that is explicitly deferred to a future spec
- Do NOT alter the existing create-create example or the surrounding instruction text

**FR-3: Auto-Summarization (requires DB migration)**
- Add `contextSummary String? @db.Text @map("context_summary")` field to the `AiConversation` model in `prisma/schema.prisma`; run migration named `add_context_summary_to_ai_conversations`; the column is nullable so no backfill is needed
- Add `SUMMARIZE_THRESHOLD = 40` constant to `features/ai-assistant/constants/ai-assistant.constants.ts` with a JSDoc comment explaining its purpose
- Create `features/ai-assistant/data/update-conversation-summary.data.ts` — a data function that updates `contextSummary` on a given `AiConversation` record; follows the same Prisma update style as `find-or-create-conversation.data.ts`
- Create `features/ai-assistant/services/summarize-conversation.service.ts` — builds a summarization prompt instructing the model to produce a compact single-turn summary of what the user asked and what the assistant did (products created/edited, queries run, pending context); calls `generateText` from `ai` using `google('gemini-2.0-flash-lite')` from `@ai-sdk/google` with `maxTokens: 300`; returns the generated summary string
- In `app/api/ai/chat/route.ts`, after step 7 (load conversation history) and before step 9 (streamText call): check if `totalCount > SUMMARIZE_THRESHOLD` AND `conversation.contextSummary` is null; if both conditions are true, call `summarizeConversationService` and then `updateConversationSummaryData`; wrap the entire block in try/catch and fail silently (log error, continue) so a summarization failure never breaks the user's request
- In the route's context assembly, if `conversation.contextSummary` is not null, prepend a synthetic `[{ role: 'user', content: 'Resumen de conversación anterior:' }, { role: 'assistant', content: conversation.contextSummary }]` pair before the `modelMessages` array built from `historyMessages`
- `totalCount` is already returned by `getConversationMessagesData` — no extra DB query needed for the threshold check
- Summarize once per conversation (when `contextSummary` is null); rolling re-summarization as the conversation grows past 40 is deferred to reliability v2

**FR-4: Tool Failure Retry Guidance**
- In `features/ai-assistant/services/build-system-prompt.service.ts`, add a new "Errores de herramientas" section to the system prompt
- Instruct the model to: (a) explicitly state which operation failed and what the error message was; (b) offer the user the option to retry only that specific failed operation; (c) in a multi-task sequence, still report all successful results — never silently skip or omit a failed operation
- This is a system prompt change only — no changes to tool definitions or route handler

## Visual Design

No visual assets provided for this feature.

## Existing Code to Leverage

**`features/ai-assistant/services/ai-tools.service.ts` — list_products execute function**
- The unfiltered path (`filtered = items`) already assembles the full text list; the 20-item cap is inserted in this same code path, before the text-building loop
- The `onResult` callback pattern must continue to be called with the (possibly truncated) text output, not the raw array

**`features/ai-assistant/data/get-conversation-messages.data.ts` — totalCount already available**
- Returns `{ messages, totalCount, isAtSoftCap }` from a single `Promise.all` with count + findMany
- Use the already-returned `totalCount` for the summarization threshold check — do not add a second count query
- The `update-conversation-summary.data.ts` data function should mirror the same Prisma singleton import style (`@/lib/prisma`)

**`app/api/ai/chat/route.ts` — summarization injection point**
- The step 7 call currently destructures only `{ messages: historyMessages }` from `getConversationMessagesData`; the implementer must update it to `{ messages: historyMessages, totalCount }` to make the count available for the threshold check — no new DB query needed, just add `totalCount` to the existing destructuring
- The summarization block belongs between the `historyMessages` load (step 7) and the `systemPrompt` build / `streamText` call (steps 8–9)
- The `capturedToolContent` / `onToolResult` side-effect pattern already in the route shows how async work is inserted in this pipeline without disrupting the streaming response
- `conversation` (the `AiConversation` record) is already in scope from step 5 (`findOrCreateConversationData`) — after migration its `contextSummary` field is available with no changes to that data function

**`features/ai-assistant/services/build-system-prompt.service.ts` — existing multi-task section**
- Lines 65–69 contain the "Tareas múltiples" section and the create-create example — append the new mixed edit+create example directly after the existing example, before the closing of that section
- The "Errores de herramientas" section is a new paragraph appended after "CRÍTICO — generación de texto obligatoria" and before the language instruction

**`prisma/schema.prisma` — AiConversation model**
- The model at line 1705 has `id`, `userId`, `storeId`, `closedAt`, `createdAt`, `updatedAt` — add `contextSummary String? @db.Text @map("context_summary")` after `closedAt` and before `createdAt`, following the existing `@map` naming convention

## Out of Scope

- Per-step user confirmation before each operation in a multi-task sequence (deferred to a future spec)
- Rolling re-summarization once a second threshold is crossed after the first summary exists (deferred to reliability v2)
- Summarization for WhatsApp sessions (`WhatsappSession` / `WhatsappMessage` models are separate and unrelated)
- Changing the values of `CONTEXT_WINDOW_SIZE` or `CONVERSATION_SOFT_CAP`
- Pagination UI in the chat panel for tool results (the "y X más" text line is sufficient)
- Enforcing the 20-item cap inside `listProductsForAiData` data function (data layer stays at `take: 50`; cap is tool-layer only)
- Any changes to the client-side hook `use-navi-chat.ts` or any frontend components
