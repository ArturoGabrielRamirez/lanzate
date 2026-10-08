# Spec Requirements: Navi Reliability v1

## Initial Description

Navi (the AI assistant) loses coherence in long conversations or when the user asks to perform multiple tasks at once (e.g. create/edit several products). Three root causes identified:

1. **Long conversation context overflow** — accumulated messages + tool results fill Gemini Flash's context window; the model starts hallucinating or losing the thread
2. **Multi-task in a single turn** — a system prompt patch was applied in navi-polish-v1 (text instruction to do tasks sequentially), but needs deeper evaluation and possibly few-shot examples to improve adherence
3. **Large tool outputs** — `list_products` with many items saturates the available reasoning space

Proposed fixes:
- **Auto-summarization**: when conversation exceeds ~40 messages, make a cheap call (Haiku/Flash Lite) to summarize the oldest N messages and replace them with the summary + recent messages. Store summary in `AiConversation` (new column `contextSummary`). Requires a DB migration.
- **Multi-task prompting improvement**: evaluate current patch effectiveness; add few-shot examples if needed; add per-step confirmation option
- **Tool output size control**: truncate/paginate tool results (e.g. `list_products` max 20 items with "and X more" indicator)
- **Tool failure retry guidance**: when a tool call fails, clearly inform what failed and offer to retry only that task

---

## Requirements Discussion

### First Round Questions

This spec was shaped entirely via codebase research and orchestrator context, without a live Q&A session with the user. The findings below reflect what was discovered and the decisions made from that analysis.

**Q1: What is the current CONTEXT_WINDOW_SIZE and CONVERSATION_SOFT_CAP, and do those thresholds need to change?**

**Answer (from codebase):** `CONTEXT_WINDOW_SIZE = 15` (last 15 messages sent to the model) and `CONVERSATION_SOFT_CAP = 100` (hard block at 100 messages per conversation). Both constants live in `features/ai-assistant/constants/ai-assistant.constants.ts`. These values are sufficient — the soft cap prevents runaway growth, and 15 messages is a reasonable recent-context window. The summarization feature will bridge the gap between old messages and the context window, so the window size itself does not need to increase.

**Q2: Is the multi-task system prompt instruction already in place, and is it sufficient?**

**Answer (from codebase):** Yes — `build-system-prompt.service.ts` has a full "Tareas múltiples en un mismo turno" section with sequential execution rules and one example covering `create_product`. The rules are detailed and explicit. However, the example only demonstrates a create-create sequence. An additional example for an edit-edit or mixed create+edit sequence would improve adherence when the user mixes mutation types. Conclusion: keep the existing text instruction, add one more concrete few-shot example for mixed-type multi-task scenarios.

**Q3: How many products can `list_products` return today, and where is the cap enforced?**

**Answer (from codebase):** `listProductsForAiData` in `features/ai-assistant/data/list-products-for-ai.data.ts` fetches up to 50 products via `take: 50`. The `list_products` tool in `ai-tools.service.ts` then applies client-side filtering if `name_filter` is set, and formats the result as a numbered text list with ~100 chars per line. A 50-item unfiltered result is ~5,000 characters of tool output. The cap should be enforced in the tool's `execute` function (tool service layer, not the route), consistent with the orchestrator's guidance. When `name_filter` is set, all matches should still be returned (user-specific search — completeness matters more than size).

**Q4: Where should auto-summarization live in the request flow, and what model should perform it?**

**Answer (from codebase + orchestrator context):** The route handler (`app/api/ai/chat/route.ts`) is the right place to inject summarization, between step 7 (load conversation history) and step 9 (call streamText). The project uses `@ai-sdk/google` exclusively; there is no Anthropic client in the AI assistant path. The summarization call should use `google('gemini-2.0-flash-lite')` (cheap, non-streamed `generateText` call). The Haiku reference in the raw idea was illustrative — Flash Lite is the correct Google equivalent.

**Q5: Should the summary update continuously as the conversation grows, or only be created once?**

**Answer (decided via analysis):** For v1, create the summary once — when `totalCount > SUMMARIZE_THRESHOLD` and `conversation.contextSummary` is null. This is simple, predictable, and sufficient given the 100-message soft cap. The summary covers messages 1 through `(totalCount - CONTEXT_WINDOW_SIZE)` at the time of first summarization. After that, context is `[summary] + last CONTEXT_WINDOW_SIZE messages`. Continuous re-summarization (growing summary) is deferred to a future version.

**Q6: How should tool failure retry guidance be implemented?**

**Answer (from codebase):** The write tools (`create_product`, `edit_product`) already return structured `{ success: false, error, summary }` on failure, and the system prompt already requires generating text after every tool call. The gap is that the model has no explicit instruction about what to say when a tool fails. A new "Errores de herramientas" section in the system prompt should tell the model to: (a) clearly state which operation failed and why, (b) offer to retry only that specific operation, (c) never silently skip failed operations in a multi-task sequence.

---

### Existing Code to Reference

**Similar Features Identified:**

- Feature: Route handler context assembly — Path: `app/api/ai/chat/route.ts`
  - Step 5–9 (conversation load → streamText call) is the exact integration point for summarization injection
  - The `capturedToolContent` / `onToolResult` pattern shows how async side effects are captured in the route

- Feature: `getConversationMessagesData` — Path: `features/ai-assistant/data/get-conversation-messages.data.ts`
  - Returns `{ messages, totalCount, isAtSoftCap }` — `totalCount` is already available for the summarization threshold check
  - The query pattern (count + findMany in a single Promise.all) should be reused in the summary update data function

- Feature: `findOrCreateConversationData` — Path: `features/ai-assistant/data/find-or-create-conversation.data.ts`
  - Shows how `AiConversation` records are read and created via Prisma — the update pattern for `contextSummary` should follow the same style

- Feature: `listProductsForAiData` — Path: `features/ai-assistant/data/list-products-for-ai.data.ts`
  - The data function already caps at 50 via `take: 50`; the tool service layer (`ai-tools.service.ts`) formats the final text — the 20-item cap belongs in the tool `execute` function, not in the data function

- Feature: Multi-task system prompt section — Path: `features/ai-assistant/services/build-system-prompt.service.ts`
  - Lines 65–69: existing "Tareas múltiples" instruction — the new few-shot example is appended here

---

### Follow-up Questions

No follow-up questions were needed. The codebase research and orchestrator context provided sufficient clarity to shape all four reliability areas.

---

## Visual Assets

No visual assets provided.

---

## Requirements Summary

### Functional Requirements

**FR-1: Tool Output Size Control**
- `list_products` unfiltered (no `name_filter`): cap rendered output at 20 items; when more than 20 exist, append a line "...y X productos más no se muestran. Usá name_filter para buscar uno específico."
- `list_products` filtered (`name_filter` set): show all matches regardless of count (completeness is required for disambiguation)
- Other tools (`list_branches`, `get_stats`) return small, bounded outputs and do not need size capping
- Implementation location: `ai-tools.service.ts`, inside the `list_products` tool `execute` function

**FR-2: Multi-Task Prompting Improvement**
- Evaluate the existing "Tareas múltiples en un mismo turno" section — it is detailed and includes a create-create example
- Add one additional few-shot example covering a mixed edit+create scenario (e.g., "editá el producto A y creá el producto B")
- No per-step user confirmation is introduced in this version — that is explicitly deferred to a future spec
- Implementation location: `build-system-prompt.service.ts`

**FR-3: Auto-Summarization**
- Add `contextSummary String? @db.Text @map("context_summary")` column to `AiConversation` model in `prisma/schema.prisma`
- Add a new constant `SUMMARIZE_THRESHOLD = 40` to `ai-assistant.constants.ts`
- Trigger: when `totalCount > SUMMARIZE_THRESHOLD` AND `conversation.contextSummary` is null
- Summarization scope: messages from index 1 through `totalCount - CONTEXT_WINDOW_SIZE` (everything older than the context window)
- Summarization model: `google('gemini-2.0-flash-lite')` via non-streamed `generateText` call
- Summarization prompt: instruct the model to produce a compact summary of what the user asked, what the assistant did (products created/edited, queries run), and any pending context — written as a single assistant turn
- Context assembly in the route: if `contextSummary` is present, prepend a synthetic `[{ role: 'user', content: 'Resumen de conversación anterior:' }, { role: 'assistant', content: contextSummary }]` pair before the last `CONTEXT_WINDOW_SIZE` messages
- New data function: `features/ai-assistant/data/update-conversation-summary.data.ts` — updates `contextSummary` on an `AiConversation` record
- New service: `features/ai-assistant/services/summarize-conversation.service.ts` — builds the summarization prompt, calls `generateText`, returns the summary string
- Route integration: inject after step 7 (load history) and before step 9 (streamText call) in `app/api/ai/chat/route.ts`
- Re-summarization (growing summary as conversation grows past 40) is out of scope for this version

**FR-4: Tool Failure Retry Guidance**
- Add a new "Errores de herramientas" section to the system prompt in `build-system-prompt.service.ts`
- Instruct the model to: (a) explicitly state which operation failed and what the error was, (b) offer the user the option to retry only that specific operation, (c) continue reporting results for any operations that did succeed in a multi-task sequence — never silently swallow failures
- This is a system prompt-only change — no code changes to the tool definitions

### Reusability Opportunities

- `getConversationMessagesData` already returns `totalCount` — no additional DB query needed for the summarization threshold check
- `findOrCreateConversationData` pattern shows the Prisma select structure for reading `contextSummary` from the conversation (the `findFirst` result will now include the new column automatically after migration)
- `buildReadTools` / `buildWriteTools` pattern with `onResult` callback shows how to add new logic inside tool `execute` functions without changing the route handler signature
- The existing `capturedToolContent` mechanism in the route provides a model for injecting async side-effect work before `streamText` is called

### Scope Boundaries

**In Scope:**
- Adding `contextSummary` column to `AiConversation` and the required Prisma migration
- New `SUMMARIZE_THRESHOLD` constant
- New `update-conversation-summary.data.ts` data function
- New `summarize-conversation.service.ts` service
- Route handler update to inject summarization and use summary in context assembly
- `list_products` tool output cap at 20 unfiltered items
- Multi-task few-shot example addition in system prompt
- Tool failure retry guidance addition in system prompt

**Out of Scope:**
- Per-step user confirmation before each operation in a multi-task sequence (deferred)
- Growing/rolling re-summarization after the first summary is created (deferred to reliability v2)
- Summarization for WhatsApp sessions (`WhatsappSession` / `WhatsappMessage` models are separate)
- Changing `CONTEXT_WINDOW_SIZE` or `CONVERSATION_SOFT_CAP` values
- Pagination UI in the chat for tool results (summary text in the output is sufficient)
- Cap enforcement in `listProductsForAiData` data function (stays at 50 in DB; cap is in the tool layer)

### Technical Considerations

- The project uses `@ai-sdk/google` with Gemini Flash; the summarization call must use the same SDK (`generateText` from `ai`, model from `@ai-sdk/google`) — no Anthropic client should be introduced
- Prisma migration is required before the summarization code can be deployed; the column is nullable so no backfill is needed for existing conversations
- The `findOrCreateConversationData` function currently returns `AiConversation` — after migration, the new `contextSummary` field will be available on the returned object without any changes to that function
- `generateText` (non-streamed) for summarization should have a short timeout and a `maxTokens` limit (e.g., 300 tokens) to keep the cost negligible and the summary compact
- The summarization is a fire-and-remember side effect — if it fails (network, quota), the route should proceed without the summary rather than failing the user's request; wrap in try/catch and log the error
- All new files follow the project's file naming conventions: `kebab-case` with `.data.ts` / `.service.ts` suffixes, `@/` imports only, functions not classes
