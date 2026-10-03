# Specification: Navi Context Persistence — Store Selector + Permission Guards

## Goal

Add a store selector to the Navi AI panel so any user (owner or employee) can choose which store they are working with, and enforce per-employee permission guards on AI tools and the system prompt so Navi only offers and executes actions the user is allowed to perform.

## User Stories

- As a user with multiple stores or employee memberships, I want to pick which store Navi works with before I start chatting, so I get accurate context without mixing up data.
- As a store employee, I want Navi to respect my permissions so it never executes (or even suggests) actions I am not allowed to do.

## Specific Requirements

**Store selector in the panel header**
- Render a compact selector in `AiAssistantPanel`'s header row, between the mascot and the title, that lists every store the user owns plus every store where they are an active employee.
- Source the list from `findUserStoresData(userId)` — it already returns both owned and employee stores with a `role: 'OWNER' | 'EMPLOYEE'` discriminant.
- Show the store name; optionally suffix with "(empleado)" when `role === 'EMPLOYEE'` to visually distinguish.
- Changing the selected store resets in-panel state (clears messages, cancels in-flight requests, resets mascot) exactly like `startNewConversation()` — no DB conversation is created until the first message is sent.
- Persist the selected `storeId` to `localStorage` (key: `navi_active_store`) so it survives panel close/reopen within and across sessions.
- When the user has only one store (owned or as employee), skip the selector UI entirely and use that store directly.
- When the user has no stores at all, show the existing "no store" empty state without changes.

**Access context derivation**
- Create a new data function `get-navi-store-access.data.ts` in `features/ai-assistant/data/` that, given `userId` and `storeId`, returns an `AccessContextResult`:
  - If the user owns the store: `{ isOwner: true, permissions: null, storeName: string }`.
  - If the user is an active employee: `{ isOwner: false, permissions: StoreEmployeePermissions, storeName: string }`.
  - If the user has neither relationship: `null` (used as an auth guard in the route handler).
- This function queries `prisma.store` and `prisma.storeEmployee` (the `can_*` permission columns already exist on the model).
- Define the `AccessContextResult` type in `features/ai-assistant/types/ai-assistant.types.ts`.

**Permission guards in AI tools**
- Update `buildReadTools` and `buildWriteTools` signatures to accept a second required parameter `accessContext: NaviAccessContext` where `NaviAccessContext` is `{ isOwner: true } | { isOwner: false; permissions: StoreEmployeePermissions }`.
- In `get_stats.execute`: if `!accessContext.isOwner && !accessContext.permissions.can_view_reports`, return the string `"No tenés permisos para ver las estadísticas de esta tienda."` and call `onResult?.('get_stats', ...)` with that string — do not call the data layer.
- In `create_product.execute`: if `!accessContext.isOwner && !accessContext.permissions.can_create_products`, return `{ success: false, error: 'Sin permiso', summary: "No tenés permisos para crear productos en esta tienda." }` and call `onResult?.`.
- In `edit_product.execute`: same pattern checking `can_update_products`.
- `list_products` and `list_branches` remain open to all — no permission guard needed.

**Route handler auth update**
- In `app/api/ai/chat/route.ts`, replace the `getOwnedStoreByIdData` check (step 3) with a call to the new `getNaviStoreAccessData(storeId, dbUserId)`.
- If the result is `null`, return 403 as before.
- Pass the derived `accessContext` (without `storeName`) to `buildReadTools` and `buildWriteTools`.
- Pass `storeName` to `buildSystemPromptService` as today.

**System prompt enrichment**
- Extend `BuildSystemPromptParams` with `accessContext: NaviAccessContext`.
- In `buildSystemPromptService`, append a "Contexto de acceso" block after the language instruction:
  - Owner: `"El usuario es el DUEÑO de la tienda. Puede realizar cualquier acción disponible."`
  - Employee with full permissions: list the allowed action categories in natural language.
  - Employee with restricted permissions: explicitly state what the user CANNOT do (e.g., "NO puede crear ni editar productos, NO puede ver estadísticas") so Navi avoids suggesting blocked actions.
- Build the restriction list by checking each `can_*` field and composing a human-readable sentence, not a raw JSON dump.

**Client-side selector loading**
- In `AiAssistantPanel`, fetch the store list on mount via a new server action `getNaviStoreListAction(userId)` that wraps `findUserStoresData`.
- Show a minimal loading skeleton (one line, same height as selector) while fetching; show nothing extra on error (fall back to single-store or no-store behavior).
- The selector must not render in the panel header when there is only one store — avoid visual noise for the common case.
- Use `Popover` + a scrollable list of buttons (no `<select>`) to match the Radix UI / shadcn pattern used throughout the app.

**`AiAssistantPanelProps` and `UseNaviChatParams` updates**
- Remove `storeId: string | null` from `AiAssistantPanelProps` — the panel now manages its own active store from the selector.
- Keep `userId` and `planType`; add `initialStoreId: string | null` (the owner's first store, passed from layout as before, used as the pre-selected default when localStorage has no value).
- Update `UseNaviChatParams` to accept `storeId: string | null` and skip the fetch when null.
- The private layout passes `initialStoreId={defaultStoreId}` (unchanged call to `getFirstStoreIdData`).

## Existing Code to Leverage

**`findUserStoresData` in `features/stores/data/find-user-stores.data.ts`**
- Already returns owned stores and active employee stores in one Promise.all, with `role: 'OWNER' | 'EMPLOYEE'` and the full serialized store shape including `name` and `id`.
- Use directly as the data source for the selector list; no new query needed for the store list itself.

**`SidebarAccessContext` / `StoreEmployeePermissions` in `features/employees/types/employee.types.ts`**
- `SidebarAccessContext` is `{ isOwner: true; permissions: null } | { isOwner: false; permissions: StoreEmployeePermissions }`.
- `StoreEmployeePermissions` is already a `Pick<StoreEmployee, 'can_create_orders' | 'can_update_orders' | ...>` covering all relevant guards.
- Reuse or re-export these types from `ai-assistant.types.ts` rather than duplicating them.

**`buildReadTools` / `buildWriteTools` in `features/ai-assistant/services/ai-tools.service.ts`**
- The existing `ToolResultCallback` type and `onResult?.()` pattern are the injection point for permission denial messages — keep the same shape and call pattern.
- The closure-captured `storeId` pattern for cross-store protection remains unchanged; only add the `accessContext` parameter.

**`useNaviChat` in `features/ai-assistant/hooks/use-navi-chat.ts`**
- The `storageKey(storeId)` / `loadMessages` / `saveMessages` functions already handle per-store session persistence in `sessionStorage`.
- When the user switches stores in the selector, call `startNewConversation()` (already clears messages and aborts in-flight) and then update `storeId` — the existing session-storage keying will naturally isolate chats per store.

**`AiAssistantPanel` in `features/ai-assistant/components/ai-assistant-panel/ai-assistant-panel.tsx`**
- `PanelHeaderContent` already has a flex row with a gap; the store selector inserts as a compact element between the mascot and the title string.
- The `view` / `selectedConversationId` state reset on `startNewConversation` is the correct reset path when the user changes stores.

## Out of Scope

- Persisting full Zustand chat state across routes (deferred to a future spec).
- New AI tools beyond the existing five (list_products, list_branches, get_stats, create_product, edit_product).
- Any Prisma schema migrations — all permission columns already exist on `StoreEmployee`.
- Employee write-back: Navi cannot change employee permissions.
- Cross-store analytics or comparisons.
- WhatsApp bot or any off-app surface.
- `can_manage_stock`, `can_create_orders`, `can_update_orders`, `can_manage_branches`, `can_manage_employees`, `can_manage_store`, `can_process_refunds` — these permissions exist but no current AI tool maps to them; include them in the system prompt description only, do not add new tool guards for them.
- Conversation history view scoped per-store in the history panel (it already uses `storeId` correctly).
- Mobile vs desktop layout changes beyond inserting the selector into the existing header row.
