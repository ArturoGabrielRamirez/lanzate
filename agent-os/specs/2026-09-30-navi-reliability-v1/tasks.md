# Task Breakdown: Navi Reliability v1

## Overview
Total Tasks: 4 task groups, 22 sub-tasks

Implementation order follows the dependency chain:
- FR-1 and FR-2 are independent tool/service layer changes with no external dependencies
- FR-4 is a system prompt change with no migration dependency (implement before FR-3)
- FR-3 requires a DB migration and must be implemented last

## Task List

---

### Tool Service Layer

#### Task Group 1: FR-1 — Tool Output Size Control
**Dependencies:** None

- [ ] 1.0 Cap `list_products` unfiltered output at 20 items
  - [ ] 1.1 Write 2–4 focused tests for the tool output cap
    - Test file: `__tests__/features/ai-assistant/ai-tools.service.test.ts`
    - Test: unfiltered list with >20 items renders exactly 20 items and appends the "...y X productos más" line
    - Test: unfiltered list with <=20 items renders all items with no truncation line
    - Test: filtered list (name_filter set) with any number of matches renders all of them without truncation
    - Test: the truncation count X in the appended line is exactly `filtered.length - 20`
  - [ ] 1.2 Edit `features/ai-assistant/services/ai-tools.service.ts`
    - Locate the `list_products` tool `execute` function, specifically the unfiltered path where `filtered = items`
    - After `filtered` is assigned and before the text-building loop, check `if (!name_filter && filtered.length > 20)`
    - Slice: `const displayed = name_filter ? filtered : filtered.slice(0, 20)`
    - Build the text list from `displayed` instead of `filtered`
    - After the text list is built, if the list was truncated append: `\n...y ${filtered.length - 20} productos más no se muestran. Usá name_filter para buscar uno específico.`
    - The `onResult` callback continues to receive the final (possibly truncated) text string — do not change its signature
    - Do NOT change `listProductsForAiData` — data layer keeps `take: 50`
    - Do NOT touch `list_branches` or `get_stats` execute functions
  - [ ] 1.3 Ensure Task Group 1 tests pass
    - Run ONLY the tests written in 1.1
    - Do NOT run the full test suite at this stage

**Acceptance Criteria:**
- The 2–4 tests written in 1.1 pass
- Unfiltered `list_products` with more than 20 results renders exactly 20 items and the "...y X más" line
- Filtered `list_products` returns all matches regardless of count
- No changes to the data layer (`listProductsForAiData` still fetches up to 50)

---

### System Prompt Layer

#### Task Group 2: FR-2 — Multi-Task Few-Shot Example
**Dependencies:** None (can be developed in parallel with Task Group 1)

- [ ] 2.0 Add mixed edit+create few-shot example to system prompt
  - [ ] 2.1 Write 2 focused tests for the updated system prompt content
    - Test file: `__tests__/features/ai-assistant/build-system-prompt.service.test.ts`
    - Test: the generated prompt contains the new mixed edit+create example scenario text (e.g., check for "edit_product" followed by "create_product" within the multi-task section)
    - Test: the existing create-create example is still present and unmodified (regression guard)
  - [x] 2.2 Edit `features/ai-assistant/services/build-system-prompt.service.ts`
    - Locate the "Tareas múltiples en un mismo turno" section (around lines 65–69)
    - After the existing create-create example and before the closing of that section, append a new few-shot example
    - Scenario: user says "editá el producto A y creá el producto B"
    - Show the model: (1) call `list_products` with `name_filter: "A"` to find product A's ID, (2) call `edit_product` with the found ID, show its result, (3) call `create_product` for B, show its result, (4) summarize both results in a single assistant reply
    - Do NOT add per-step user confirmation — that is out of scope for this spec
    - Do NOT alter the existing create-create example or any surrounding instruction text
  - [x] 2.3 Ensure Task Group 2 tests pass
    - Run ONLY the tests written in 2.1
    - Do NOT run the full test suite at this stage

**Acceptance Criteria:**
- The 2 tests written in 2.1 pass
- The existing create-create example is unchanged (regression guard passes)
- The new mixed edit+create few-shot example is present and follows the correct call sequence: name_filter lookup → edit_product → create_product → summary

---

#### Task Group 3: FR-4 — Tool Failure Retry Guidance
**Dependencies:** None (system prompt change only; implement before FR-3 to avoid migration dependency)

- [ ] 3.0 Add "Errores de herramientas" section to system prompt
  - [ ] 3.1 Write 2 focused tests for the tool failure guidance section
    - Test file: `__tests__/features/ai-assistant/build-system-prompt.service.test.ts` (extend the same file used in 2.1)
    - Test: the generated prompt contains an "Errores de herramientas" section header
    - Test: the section text includes instructions about reporting failed operation name, offering to retry the specific operation, and not silently skipping failures in multi-task sequences
  - [x] 3.2 Edit `features/ai-assistant/services/build-system-prompt.service.ts`
    - Append a new "Errores de herramientas" section after "CRÍTICO — generación de texto obligatoria" and before the language instruction
    - The section must instruct the model to:
      (a) explicitly state which operation failed and what the error message was
      (b) offer the user the option to retry only that specific failed operation
      (c) in a multi-task sequence, still report all successful results — never silently skip or omit a failed operation
    - This is a system prompt text change only — do NOT modify tool definitions, the route handler, or any other file
  - [x] 3.3 Ensure Task Group 3 tests pass
    - Run ONLY the tests written in 3.1 (plus re-run 2.1 as regression check since both target the same file)
    - Do NOT run the full test suite at this stage

**Acceptance Criteria:**
- The 2 tests written in 3.1 pass
- The "Errores de herramientas" section is present in the generated system prompt
- No changes to tool definitions, route handler, or any file other than `build-system-prompt.service.ts`
- All Task Group 2 tests still pass (no regression)

---

### Database + Route Layer

#### Task Group 4: FR-3 — Auto-Summarization
**Dependencies:** Task Groups 1, 2, 3 (implement last — requires DB migration)

- [ ] 4.0 Implement conversation auto-summarization end to end
  - [ ] 4.1 Write 3–6 focused tests for summarization
    - Test file: `__tests__/features/ai-assistant/summarize-conversation.service.test.ts`
    - Test: `summarizeConversationService` returns a non-empty string when given a list of messages (mock `generateText` to return a canned summary)
    - Test: `updateConversationSummaryData` calls `prisma.aiConversation.update` with the correct `contextSummary` value
    - Test: the route injects the synthetic summary message pair when `contextSummary` is not null (integration-level test or unit test with mocked data functions)
    - Test: a summarization failure (thrown error in `summarizeConversationService`) does NOT propagate — the route continues and returns a valid stream response
    - Test: when `totalCount <= SUMMARIZE_THRESHOLD`, summarization is NOT triggered
  - [ ] 4.2 Add `contextSummary` to Prisma schema
    - Edit `prisma/schema.prisma`
    - In the `AiConversation` model (around line 1705), add `contextSummary String? @db.Text @map("context_summary")` after `closedAt` and before `createdAt`, following the existing `@map` naming convention
  - [ ] 4.3 Run Prisma migration
    - Command: `bunx prisma migrate dev --name add_context_summary_to_ai_conversations`
    - The column is nullable — no backfill or data migration is needed
    - Verify the generated migration SQL file is correct before proceeding
  - [ ] 4.4 Add `SUMMARIZE_THRESHOLD` constant
    - Edit `features/ai-assistant/constants/ai-assistant.constants.ts`
    - Add `export const SUMMARIZE_THRESHOLD = 40;`
    - Add a JSDoc comment explaining: this is the number of total conversation messages above which a one-time context summary is generated to keep older history accessible within the context window
  - [ ] 4.5 Create `update-conversation-summary.data.ts`
    - File: `features/ai-assistant/data/update-conversation-summary.data.ts`
    - Import `prisma` from `@/lib/prisma`
    - Export a function `updateConversationSummaryData(conversationId: string, summary: string): Promise<void>`
    - Use `prisma.aiConversation.update({ where: { id: conversationId }, data: { contextSummary: summary } })`
    - Mirror the Prisma singleton import style used in `find-or-create-conversation.data.ts`
    - Use `@/` imports only — no relative imports
  - [ ] 4.6 Create `summarize-conversation.service.ts`
    - File: `features/ai-assistant/services/summarize-conversation.service.ts`
    - Import `generateText` from `ai` and `google` from `@ai-sdk/google`
    - Accept a `messages` array (the conversation history slice to summarize)
    - Build a summarization prompt instructing the model to produce a compact single-turn summary of: what the user asked, what the assistant did (products created/edited, queries run), and any pending context — output written as a single assistant turn
    - Call `generateText` with `model: google('gemini-2.0-flash-lite')` and `maxTokens: 300`
    - Return the generated summary string (`result.text`)
    - Export as a named function `summarizeConversationService`
    - Use `@/` imports only — no relative imports
  - [ ] 4.7 Update route handler: fix destructuring and inject summarization
    - File: `app/api/ai/chat/route.ts`
    - **Step 7 destructuring fix (critical):** update the existing destructuring of `getConversationMessagesData`'s return value from `{ messages: historyMessages }` to `{ messages: historyMessages, totalCount }` — this makes the count available without any new DB query
    - Between step 7 (load conversation history) and step 9 (systemPrompt build / streamText call), add the summarization block:
      ```
      if (totalCount > SUMMARIZE_THRESHOLD && conversation.contextSummary === null) {
        try {
          const summary = await summarizeConversationService(historyMessages);
          await updateConversationSummaryData(conversation.id, summary);
          conversation.contextSummary = summary;
        } catch (err) {
          console.error('[navi] summarization failed, continuing without summary', err);
        }
      }
      ```
    - In the context assembly (before the `streamText` call), if `conversation.contextSummary` is not null, prepend a synthetic message pair before `modelMessages`:
      ```
      const summaryMessages = conversation.contextSummary
        ? [
            { role: 'user' as const, content: 'Resumen de conversación anterior:' },
            { role: 'assistant' as const, content: conversation.contextSummary },
          ]
        : [];
      // then spread summaryMessages before historyMessages when building modelMessages
      ```
    - Import `SUMMARIZE_THRESHOLD` from `@/features/ai-assistant/constants/ai-assistant.constants`
    - Import `summarizeConversationService` from `@/features/ai-assistant/services/summarize-conversation.service`
    - Import `updateConversationSummaryData` from `@/features/ai-assistant/data/update-conversation-summary.data`
    - `conversation` is already in scope from step 5 — no changes to `findOrCreateConversationData` are needed
  - [ ] 4.8 Ensure Task Group 4 tests pass
    - Run ONLY the tests written in 4.1
    - Verify the migration ran successfully (`bunx prisma migrate status`)
    - Do NOT run the full test suite at this stage

**Acceptance Criteria:**
- The 3–6 tests written in 4.1 pass
- Migration `add_context_summary_to_ai_conversations` applied successfully
- `SUMMARIZE_THRESHOLD = 40` constant is present with JSDoc
- `updateConversationSummaryData` and `summarizeConversationService` exist and follow project naming/import conventions
- Route destructures `totalCount` from `getConversationMessagesData` (no second DB query)
- Summarization failure is caught and logged — it never breaks the user's streaming response
- When `contextSummary` is present, the synthetic summary message pair is prepended before `modelMessages`

---

### Testing

#### Task Group 5: Test Review and Gap Analysis
**Dependencies:** Task Groups 1–4

- [ ] 5.0 Review existing tests and fill critical gaps only
  - [ ] 5.1 Review all tests written in Task Groups 1–4
    - Review the 2–4 tests from Task Group 1 (tool output cap)
    - Review the 2 tests from Task Group 2 (multi-task few-shot)
    - Review the 2 tests from Task Group 3 (tool failure guidance)
    - Review the 3–6 tests from Task Group 4 (auto-summarization)
    - Total existing tests: approximately 9–14 tests
  - [ ] 5.2 Analyze coverage gaps for this feature only
    - Identify any critical user-facing flows that are not yet covered by the above tests
    - Focus exclusively on the four FR areas of this spec
    - Do NOT assess application-wide test coverage
    - Priority: end-to-end flows over unit-level gaps
  - [ ] 5.3 Write up to 5 additional strategic tests maximum
    - Add tests only if a critical gap is found — do not add tests to reach a coverage target
    - Suggested candidate: an integration-style test confirming that when both `list_products` cap AND summarization are in effect in the same request, neither interferes with the other
    - Skip edge cases, performance tests, and any scenario not directly tied to the four FRs
  - [ ] 5.4 Run all feature-specific tests
    - Run ONLY tests related to this spec's four FRs (tests from 1.1, 2.1, 3.1, 4.1, and any from 5.3)
    - Expected total: approximately 14–19 tests maximum
    - Do NOT run the full application test suite

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 14–19 tests total)
- Critical user flows for all four FRs are covered
- No more than 5 additional tests added in the gap-fill step
- No application-wide test coverage work performed

---

## Execution Order

```
Task Group 1 (FR-1: list_products cap)         ─┐
Task Group 2 (FR-2: multi-task few-shot)        ─┤ can run in parallel
Task Group 3 (FR-4: tool failure guidance)      ─┘
        ↓
Task Group 4 (FR-3: auto-summarization + migration)   ← must be last
        ↓
Task Group 5 (Test Review & Gap Analysis)
```

Note: FR-4 is implemented as Task Group 3 (before FR-3/Task Group 4) because it has no migration dependency and is purely a system prompt change. FR-3 is implemented last because it is the only area that requires a Prisma DB migration.
