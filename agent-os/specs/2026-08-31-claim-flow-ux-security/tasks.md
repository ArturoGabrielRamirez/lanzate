# Task Breakdown: Claim Flow UX & Security

## Overview
Total Tasks: 6 groups, ~32 sub-tasks

## Task List

### Data & Types Layer

#### Task Group 1: Data Functions and Type Definitions
**Dependencies:** None

- [x] 1.0 Complete data layer and shared types
  - [x] 1.1 Write 2-4 focused tests for the new data functions
    - Test `getClaimableOrdersByEmailData` returns only orders where `userId = null AND customerEmail = email`
    - Test `claimSelectedOrdersByIdsData` updates only IDs that belong to the given email and have `userId = null` (does not claim foreign or already-owned orders)
    - Limit to these 2-4 tests; skip edge cases
  - [x] 1.2 Create `getClaimableOrdersByEmailData` in `features/storefront/orders/data/get-claimable-orders-by-email.data.ts`
    - Prisma `findMany` where `{ userId: null, customerEmail: email }`, ordered by `createdAt desc`
    - Select: `id`, `saleNumber`, `createdAt`, `total`, `currency`, `store { name }`, `branch { name }`
    - Serialize `total` Decimal to `number` and `createdAt` to ISO string before returning
    - Follow the shape of `getBuyerOrdersData` in `features/storefront/orders/data/get-buyer-orders.data.ts` as reference
  - [x] 1.3 Create `claimSelectedOrdersByIdsData` in `features/storefront/orders/data/claim-anonymous-orders-by-email.data.ts` (new export in the same file) or a new companion file
    - Prisma `updateMany` where `{ id: { in: ids }, userId: null, customerEmail: email }`
    - Returns the count of actually updated records
    - Import from `@/features/core` (never create a new Prisma instance)
  - [x] 1.4 Create `unclaimOrderData` in `features/sales/data/unclaim-order.data.ts`
    - Prisma `updateOne` (update) where `{ id: orderId, storeId }` setting `userId: null`
    - The `storeId` scope prevents cross-store tampering
    - Returns the updated order
  - [x] 1.5 Define new and updated shared types
    - Add `ClaimableOrder` type to `features/auth/types/` (e.g., `features/auth/types/data.ts` or `features/auth/types/index.ts`)
      - Fields: `id`, `saleNumber`, `createdAt` (ISO string), `total` (number), `currency`, `store: { name }`, `branch: { name }`
    - Add `ClaimableOrderCardProps` to `features/auth/types/components.ts`
      - Fields: `order: ClaimableOrder`, `checked?: boolean`, `onCheckedChange?: (checked: boolean) => void`
    - Add `ClaimOrdersPanelProps` to `features/auth/types/components.ts`
      - Fields: `orders: ClaimableOrder[]`, `locale: string`
    - Add `ClaimedOrdersBannerProps` to `features/auth/types/components.ts`
      - Fields: `claimedCount: number`
    - Update `ClaimPageProps` in `features/auth/types/components.ts`: remove `count` from `searchParams`; keep only `redirect`
    - Add `GlobalBuyerOrder` type for the My Orders page (can live in `features/auth/types/` or `features/global/types/`)
  - [x] 1.6 Export new types through the relevant barrel `index.ts` files
  - [x] 1.7 Ensure data layer tests pass
    - Run ONLY the 2-4 tests written in 1.1
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2-4 tests written in 1.1 pass
- `getClaimableOrdersByEmailData` returns serialized orders with store/branch names, ordered by date desc
- `claimSelectedOrdersByIdsData` respects email + userId=null double-filter
- `unclaimOrderData` scopes update to the correct storeId
- All new types exported without TypeScript errors

---

### Actions Layer

#### Task Group 2: Server Actions
**Dependencies:** Task Group 1

- [x] 2.0 Complete the server actions layer
  - [x] 2.1 Write 2-4 focused tests for the new actions
    - Test `claimSelectedOrdersAction` rejects an empty `orderIds` array early (no DB call)
    - Test `unclaimOrderAction` returns an error when the caller does not have access to the target store
    - Limit to these 2-4 tests; skip exhaustive scenarios
  - [x] 2.2 Create `claimSelectedOrdersAction` in `features/auth/actions/claim-selected-orders.action.ts`
    - Use `actionWrapper` + `requireAuth` following `claimAnonymousOrdersAction` as the exact pattern
    - Validate input with Yup: `orderIds` must be a non-empty `array().of(string()).min(1)`
    - Call `claimSelectedOrdersByIdsData(ids, authUser.email, dbUser.id)` from the data layer
    - Fire `OrdersClaimedEmail` with the actual updated count after the DB call (fire-and-forget, same pattern as `claimAnonymousOrdersAction`)
    - Redirect to `/${locale}/my-orders?claimed=${count}` where count is the number actually updated
  - [x] 2.3 Update `claimAnonymousOrdersAction` in `features/auth/actions/claim-anonymous-orders.action.ts`
    - Change the redirect target from `/dashboard` (or wherever it currently points) to `/${locale}/my-orders?claimed=${count}`
    - No other logic changes needed
  - [x] 2.4 Create `getGlobalBuyerOrdersAction` in `features/auth/actions/` (or a suitable location)
    - Uses `requireAuth` to get the authenticated user
    - Calls a data function to fetch all orders where `userId = dbUser.id` across all stores, with `store { name }` in the select
    - Returns `ActionResponse<GlobalBuyerOrder[]>`
    - Use `actionWrapper` pattern consistent with other read actions
  - [x] 2.5 Create `unclaimOrderAction` in `features/sales/actions/unclaim-order.action.ts`
    - Use `actionWrapper` + `requireAuth` + `requireStoreAccess` following the `cancelOrderAction` pattern in `features/sales/actions/cancel-order.action.ts`
    - Validate input with Yup: `orderId` must be a non-empty string
    - Call `unclaimOrderData(orderId, storeId)` from the data layer
    - After update, revalidate the order detail path
    - Return a success message (define message constant consistent with existing patterns)
  - [x] 2.6 Export new actions through `features/auth/actions/index.ts` and `features/sales/actions/index.ts`
  - [x] 2.7 Ensure actions layer tests pass
    - Run ONLY the 2-4 tests written in 2.1
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2-4 tests written in 2.1 pass
- `claimSelectedOrdersAction` rejects empty arrays and prevents claiming foreign orders
- `claimAnonymousOrdersAction` now redirects to `/my-orders?claimed=N`
- `unclaimOrderAction` is RBAC-gated and store-scoped
- All actions use `actionWrapper` and Yup validation

---

### Claim Page Rewrite

#### Task Group 3: Claim Page Components and Shell Rewrite
**Dependencies:** Task Group 2

- [x] 3.0 Complete the claim page UI rewrite
  - [x] 3.1 Write 2-4 focused tests for claim page components
    - Test `ClaimOrdersPanel` renders "Vincular todos", "Elegir cuáles", and "No son mis pedidos" in default mode
    - Test that switching to selective mode starts all checkboxes as checked
    - Limit to these 2-4 tests; skip exhaustive interaction scenarios
  - [x] 3.2 Create `ClaimableOrderCard` server component in `features/auth/components/claimable-order-card.tsx`
    - Leaner variant of `StorefrontOrderCard` — no WhatsApp button, no "Ver pedido" link
    - Use `Card` + `CardContent` from `@/features/shadcn/ui/card` (same shadcn/ui imports as `StorefrontOrderCard`)
    - Display: padded sale number (`#0042` — reuse number-padding logic from `StorefrontOrderCard`), `store.name`, `branch.name`, formatted total with currency, localized date
    - Optional checkbox slot: when `checked` and `onCheckedChange` props are provided, render a `Checkbox` from shadcn/ui on the card
    - Props type: `ClaimableOrderCardProps` from `features/auth/types/components.ts`
    - Import with `@/` prefix; never inline prop types
  - [x] 3.3 Create `ClaimOrdersPanel` client component in `features/auth/components/claim-orders-panel.tsx`
    - `"use client"` directive at top
    - Manages two state values: `mode` (`'default' | 'selective'`) via `useState`, `selectedIds` (a `Set<string>`) via `useState`
    - On mount / when entering selective mode, initialize `selectedIds` with all order IDs (opt-out, all start CHECKED)
    - Default mode renders:
      - List of `ClaimableOrderCard` components (read-only, no checkboxes)
      - "Vincular todos" primary `Button` — calls `claimAnonymousOrdersAction` inside `useTransition`, disabled while pending
      - "Elegir cuáles" outline `Button` — sets `mode` to `'selective'` and initializes all IDs as selected
      - "No son mis pedidos" ghost `Button` or `Link` — calls `router.push('/dashboard')` client-side; no server action, no DB writes
    - Selective mode renders:
      - List of `ClaimableOrderCard` components with checkboxes; each reflects `selectedIds` state; `onCheckedChange` toggles the ID in the set
      - "Vincular seleccionados" primary `Button` — disabled when `selectedIds.size === 0`; calls `claimSelectedOrdersAction` with `Array.from(selectedIds)` inside `useTransition`
      - "Cancelar" outline `Button` — returns to default mode
    - `useTransition` provides `isPending` for loading state on both claim buttons
    - Props type: `ClaimOrdersPanelProps` from `features/auth/types/components.ts`
  - [x] 3.4 Rewrite the claim page shell in `app/[locale]/my-orders/claim/page.tsx`
    - Keep as a server component (no `"use client"`)
    - Auth check: use `createClient()` + `getUser()`; redirect to `/login` if not authenticated
    - Server-side fetch: call `getClaimableOrdersByEmailData(user.email)` directly (or via action)
    - If the returned list is empty, `redirect(/${locale}/my-orders)` immediately — do not render the claim UI
    - Pass the fetched `ClaimableOrder[]` list to `ClaimOrdersPanel` as a prop
    - Layout: `Container` with `innerClassName="py-8"` and a heading using existing typography conventions
    - Remove `searchParams.count` usage — the `ClaimPageProps` type change from Group 1 covers this
    - Delete `claim-orders-button.tsx` in `app/[locale]/my-orders/claim/` (its logic moves into `ClaimOrdersPanel`)
  - [x] 3.5 Ensure claim page tests pass
    - Run ONLY the 2-4 tests written in 3.1
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2-4 tests written in 3.1 pass
- Claim page fetches real orders server-side; shows no UI if list is empty and redirects
- `ClaimableOrderCard` displays sale number, store, branch, total, date without WhatsApp/link
- Default mode shows all three actions; selective mode starts fully checked; "Vincular seleccionados" disabled at zero checked
- "No son mis pedidos" is a client-side redirect only — no server call
- `useTransition` drives loading state on both claim buttons

---

### Global My Orders Page

#### Task Group 4: My Orders Page and Claimed Orders Banner
**Dependencies:** Task Group 2

- [x] 4.0 Complete the global My Orders page and success banner
  - [x] 4.1 Write 2-4 focused tests for the My Orders page components
    - Test `ClaimedOrdersBanner` renders the correct pluralized text for N=1 and N=3
    - Test `ClaimedOrdersBanner` is dismissed (removed from DOM) when the X button is clicked
    - Limit to these 2-4 tests
  - [x] 4.2 Create `ClaimedOrdersBanner` client component in `features/auth/components/claimed-orders-banner.tsx`
    - `"use client"` directive at top
    - Local `useState<boolean>` for dismissed state (no localStorage, no URL manipulation)
    - When dismissed is `true`, return `null`
    - Card shell style: `rounded-lg border bg-card p-4` — adapt from `PostCheckoutBanner` at `features/storefront/components/post-checkout-banner.tsx`
    - Layout: `flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between` — same as `PostCheckoutBanner`
    - Content: "Se vincularon N pedido/s a tu cuenta" with pluralization (`N === 1 ? 'pedido' : 'pedidos'`)
    - X dismiss button: `Button` variant `ghost` with `size="icon"` + `X` icon from `lucide-react`
    - "Ver pedidos" anchor: scrolls to or links to the order list section within the page
    - Props type: `ClaimedOrdersBannerProps` from `features/auth/types/components.ts`
  - [x] 4.3 Create the global My Orders page at `app/[locale]/my-orders/page.tsx`
    - Server component (no `"use client"`)
    - Auth check: redirect to `/${locale}/login?redirect=/my-orders` if not authenticated
    - Read `searchParams.claimed` as a `Promise<SearchParams>` — follow the same App Router pattern used in other pages (e.g., await the Promise before reading)
    - Parse `claimed` param: valid only if it is a positive integer; pass to `ClaimedOrdersBanner` only when valid
    - Fetch all orders for the authenticated user using `getGlobalBuyerOrdersAction`; handle loading/error/empty states
    - Layout: `Container` + `innerClassName="py-8"`
    - Page heading: "Mis pedidos"; sub-heading: "Historial de tus pedidos en todas las tiendas"
    - Render `ClaimedOrdersBanner` above the order list when `claimedCount > 0`
    - Empty state: `Package` icon from `lucide-react` + "Todavía no realizaste ningún pedido" message
    - Order list: reuse or adapt `BuyerOrdersList`/`BuyerOrdersContainer` pattern from `features/storefront/components/` — show `store.name` alongside existing order card fields
    - Page props type defined in `features/auth/types/components.ts` or a new `features/global/types/` file; follow project convention of never inlining prop types
  - [x] 4.4 Ensure My Orders page tests pass
    - Run ONLY the 2-4 tests written in 4.1
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2-4 tests written in 4.1 pass
- Unauthenticated users are redirected to `/login?redirect=/my-orders`
- `?claimed=N` renders a dismissible banner with correct pluralized copy; invalid or missing param shows no banner
- Empty state renders the Package icon and message
- Banner dismisses on X click without page reload or URL change
- Store name appears on each order in the list

---

### Admin Unclaim UI

#### Task Group 5: Admin Unclaim Button in Order Detail
**Dependencies:** Task Group 2

- [x] 5.0 Complete the admin unclaim action surface
  - [x] 5.1 Write 1-2 focused tests for the unclaim UI
    - Test that the unclaim button is visible to users with store access and calls `unclaimOrderAction`
    - Limit to 1-2 tests; skip edge cases
  - [x] 5.2 Add the unclaim button/dropdown item to `order-detail-content.tsx` in `features/sales/components/order-detail/`
    - Read the current file to understand the existing action buttons (cancel, dispatch, etc.)
    - Add an "Desclamar orden" button or dropdown item — visible only when `order.userId !== null` (only claimed orders can be unclaimed)
    - Use a `Button` variant `outline` or `destructive` (or a `DropdownMenuItem`) consistent with the existing action button style in the file
    - Call `unclaimOrderAction({ orderId })` inside `useTransition`; show a success or error toast (follow the `cancelOrderAction` call pattern in the panel)
    - Show a confirmation dialog (`AlertDialog` from shadcn/ui) before executing the action — "¿Desclamar esta orden?" with "Cancelar" and "Confirmar" options — consistent with the cancel-order dialog pattern
    - No audit log required
  - [x] 5.3 Ensure admin unclaim tests pass
    - Run ONLY the 1-2 tests written in 5.1
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 1-2 tests written in 5.1 pass
- "Desclamar orden" is visible on claimed orders (userId !== null) in the admin detail panel
- Action requires store access (enforced server-side by `requireStoreAccess`)
- Confirmation dialog prevents accidental unclaims
- Toast feedback shown after success or error

---

### Testing

#### Task Group 6: Test Review & Gap Analysis
**Dependencies:** Task Groups 1–5

- [x] 6.0 Review existing tests and fill critical gaps only
  - [x] 6.1 Review tests written in Task Groups 1–5
    - Review the 2-4 tests from data layer (Task 1.1)
    - Review the 2-4 tests from actions layer (Task 2.1)
    - Review the 2-4 tests from claim page (Task 3.1)
    - Review the 2-4 tests from My Orders page (Task 4.1)
    - Review the 1-2 tests from admin unclaim (Task 5.1)
    - Total existing tests: approximately 9–18 tests
  - [x] 6.2 Analyze test coverage gaps for THIS feature only
    - Identify critical user workflows not yet covered:
      - Full claim-all flow: user lands on claim page → selects "Vincular todos" → redirected to /my-orders with banner
      - Full selective claim flow: user enters checkbox mode → unchecks one → submits → redirected with correct count
      - Reject-all flow: "No son mis pedidos" → client-side redirect to /dashboard, no DB change
      - Empty claimable list → immediate redirect to /my-orders (no claim UI rendered)
    - Do NOT assess entire application coverage; focus only on this spec's workflows
  - [x] 6.3 Write up to 10 additional strategic tests maximum
    - Add tests only for the critical end-to-end workflows identified in 6.2 that are not covered
    - Focus on integration points: action calls data layer with correct filters; page redirects correctly on empty list; banner shows only for valid positive integer param
    - Do NOT write exhaustive unit tests for all edge cases
    - Do NOT test localStorage (out of scope) or auto-claim (out of scope)
  - [x] 6.4 Run feature-specific tests only
    - Run ONLY tests related to this spec's feature (tests from 1.1, 2.1, 3.1, 4.1, 5.1, and 6.3)
    - Expected total: approximately 19–28 tests maximum
    - Do NOT run the entire application test suite
    - Verify all critical workflows pass

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 19–28 tests total)
- Critical user journeys (claim-all, selective claim, reject-all, empty list) are covered
- No more than 10 additional tests added in 6.3
- Testing focused exclusively on this spec's feature requirements

---

## Execution Order

Recommended implementation sequence:

1. **Data & Types Layer** (Task Group 1) — foundational; all other groups depend on the types and data functions
2. **Actions Layer** (Task Group 2) — depends on data layer; consumed by all UI groups
3. **Claim Page Rewrite** (Task Group 3) — depends on actions and types; the primary user-facing change
4. **Global My Orders Page** (Task Group 4) — depends on `getGlobalBuyerOrdersAction` from Group 2; can be developed in parallel with Group 3
5. **Admin Unclaim UI** (Task Group 5) — depends on `unclaimOrderAction` from Group 2; can be developed in parallel with Groups 3–4
6. **Test Review & Gap Analysis** (Task Group 6) — runs after all implementation groups are complete

## Key Files Reference

| File | Action |
|---|---|
| `features/storefront/orders/data/get-claimable-orders-by-email.data.ts` | Create new |
| `features/storefront/orders/data/claim-anonymous-orders-by-email.data.ts` | Add `claimSelectedOrdersByIdsData` export |
| `features/sales/data/unclaim-order.data.ts` | Create new |
| `features/auth/types/components.ts` | Add new prop types; update `ClaimPageProps` |
| `features/auth/actions/claim-selected-orders.action.ts` | Create new |
| `features/auth/actions/claim-anonymous-orders.action.ts` | Update redirect target only |
| `features/auth/actions/get-global-buyer-orders.action.ts` | Create new |
| `features/sales/actions/unclaim-order.action.ts` | Create new |
| `features/auth/components/claimable-order-card.tsx` | Create new |
| `features/auth/components/claim-orders-panel.tsx` | Create new |
| `features/auth/components/claimed-orders-banner.tsx` | Create new |
| `app/[locale]/my-orders/claim/page.tsx` | Rewrite existing |
| `app/[locale]/my-orders/claim/claim-orders-button.tsx` | Delete (logic moves to `ClaimOrdersPanel`) |
| `app/[locale]/my-orders/page.tsx` | Create new |
| `features/sales/components/order-detail/order-datasheet-card.tsx` | Add unclaim button |
