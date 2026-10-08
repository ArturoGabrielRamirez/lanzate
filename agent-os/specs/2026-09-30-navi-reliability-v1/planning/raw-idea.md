Navi (the AI assistant) loses coherence in long conversations or when the user asks to perform multiple tasks at once (e.g. create/edit several products). Three root causes identified:

1. **Long conversation context overflow** — accumulated messages + tool results fill Gemini Flash's context window; the model starts hallucinating or losing the thread
2. **Multi-task in a single turn** — a system prompt patch was applied in navi-polish-v1 (text instruction to do tasks sequentially), but needs deeper evaluation and possibly few-shot examples to improve adherence
3. **Large tool outputs** — `list_products` with many items saturates the available reasoning space

Proposed fixes:
- **Auto-summarization**: when conversation exceeds ~40 messages, make a cheap call (Haiku/Flash Lite) to summarize the oldest N messages and replace them with the summary + recent messages. Store summary in `AiConversation` (new column `contextSummary`). Requires a DB migration.
- **Multi-task prompting improvement**: evaluate current patch effectiveness; add few-shot examples if needed; add per-step confirmation option
- **Tool output size control**: truncate/paginate tool results (e.g. `list_products` max 20 items with "and X more" indicator)
- **Tool failure retry guidance**: when a tool call fails, clearly inform what failed and offer to retry only that task

Key files to reference:
- `features/ai-assistant/hooks/use-navi-chat.ts` — streaming hook, message history management
- `features/ai-assistant/services/build-system-prompt.service.ts` — system prompt (multi-task patch already here)
- `app/api/ai/chat/route.ts` — streaming route handler
- `features/ai-assistant/services/whatsapp-tools.service.ts` — tool definitions
- `prisma/schema.prisma` — AiConversation model (needs contextSummary column)
