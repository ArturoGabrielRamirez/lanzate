# Specification: Claim Flow UX & Security

## Goal

Rewrite the anonymous-order claim flow so buyers see a real list of their orders before confirming, can choose which ones to claim, and land on a new global My Orders page with a success banner after claiming. Adds a minimal admin unclaim action for order-recovery edge cases.

## User Stories

- As a buyer who just verified their email, I want to see the actual orders associated with my email and choose which ones to link to my account, so that I only claim orders I recognize.
- As a store admin, I want to reset the ownership of a mistakenly-claimed order, so that the buyer with the correct email can claim it on their next login.

## Specific Requirements

**Claim Page — Server-Side Order Fetch**
- Replace the `count` searchParam display with a server-side fetch of real claimable orders (`userId = null AND customerEmail = authUser.email`)
- Remove `count` from `ClaimPageProps.searchParams` in `features/auth/types/components.ts`; keep only `redirect`
- If no claimable orders are found on page load, redirect immediately to `/[locale]/my-orders` without rendering the claim UI
- The fetch uses a new `getClaimableOrdersByEmailData` function in `features/storefront/orders/data/`

**Claim Page — Order List Display**
- Render each claimable order as a card showing: padded sale number (`#0042`), store name, branch name, formatted total with currency, and localized date
- Create a new `ClaimableOrderCard` server component in `features/auth/components/` — a leaner variant of `StorefrontOrderCard` (no WhatsApp button, no "Ver pedido" link, checkbox slot for selective mode)
- Props type for `ClaimableOrderCard` must be defined in `features/auth/types/components.ts` (not inline)
- Use `Card` + `CardContent` from shadcn/ui, consistent with `StorefrontOrderCard` layout

**Claim Page — Three Action Modes**
- Default mode renders two primary actions and a ghost escape: "Vincular todos" (primary), "Elegir cuáles" (secondary/outline), and "No son mis pedidos" (ghost or link)
- "Vincular todos" calls the existing `claimAnonymousOrdersAction` and redirects to `/{locale}/my-orders?claimed=N`
- "Elegir cuáles" enters checkbox mode — all checkboxes start CHECKED (opt-out); user unchecks to exclude; shows "Vincular seleccionados" (disabled when zero checked) and "Cancelar" to return to default mode
- "No son mis pedidos" performs a client-side `router.push('/dashboard')` with no server action, no DB writes

**Claim Page — Client Component**
- Extract all interactivity into a `ClaimOrdersPanel` client component that receives the pre-fetched `ClaimableOrder[]` list from the server page
- Manages two local state values: `mode` (`'default' | 'selective'`) and `selectedIds` (`Set<string>`)
- Uses `useTransition` for loading state on both claim paths (claim-all and claim-selected)
- Page shell (auth check, data fetch, title, layout) remains a server component

**`getClaimableOrdersByEmailData` Data Function**
- File: `features/storefront/orders/data/get-claimable-orders-by-email.data.ts`
- Prisma `findMany` where `{ userId: null, customerEmail: email }`, ordered by `createdAt desc`
- Select: `id`, `saleNumber`, `createdAt`, `total`, `currency`, `store { name }`, `branch { name }`
- Serialize `total` from `Decimal` to `number` and `createdAt` to ISO string before returning
- Return type is a new `ClaimableOrder[]` type defined in `features/auth/types/`

**`claimSelectedOrdersAction` Server Action**
- File: `features/auth/actions/claim-selected-orders.action.ts`
- Accepts `orderIds: string[]`; validate array is non-empty (return early if empty)
- Calls `requireAuth`, then `claimSelectedOrdersByIdsData(ids, authUser.email, dbUser.id)`
- Data layer filters: `{ id: { in: ids }, userId: null, customerEmail: email }` — prevents claiming already-owned or foreign orders
- After update, fires the existing `OrdersClaimedEmail` with the actual updated count (fire-and-forget)
- Redirects to `/${locale}/my-orders?claimed=N` where N is the actual count returned by the data function
- Uses `actionWrapper` + `requireAuth` following the existing `claimAnonymousOrdersAction` pattern; update that action's redirect target to `/my-orders?claimed=N` as well

**New Global `/[locale]/my-orders` Page**
- File: `app/[locale]/my-orders/page.tsx` (alongside the existing `/claim` sub-route)
- Auth-protected: redirect to `/login?redirect=/my-orders` if unauthenticated
- Reads `searchParams.claimed` (Promise-wrapped, same pattern as other App Router pages); passes value to `ClaimedOrdersBanner` only when it is a valid positive integer
- Fetches all orders for the authenticated user across all stores using a new `getGlobalBuyerOrdersAction`; data layer query includes `store { name }` in the select (no storeId filter)
- Layout uses `Container` + `innerClassName="py-8"`, heading "Mis pedidos", sub-heading "Historial de tus pedidos en todas las tiendas"
- Empty state: `Package` icon + "Todavía no realizaste ningún pedido" message
- Page type props defined in `features/auth/types/components.ts` or a new `features/global/types/` file

**`ClaimedOrdersBanner` Component**
- File: `features/auth/components/claimed-orders-banner.tsx`
- Client component — dismiss via local `useState` only (no localStorage, no URL manipulation)
- Receives `claimedCount: number` prop; renders "Se vincularon N pedido/s a tu cuenta" with pluralization
- Includes an X dismiss button (pattern from `PostCheckoutBanner`) and a "Ver pedidos" anchor that scrolls to the order list
- Rendered at the top of the /my-orders page, above the order list, only when `claimedCount > 0`
- Props type defined in `features/auth/types/components.ts`

**Admin Unclaim Order Action**
- File: `features/sales/actions/unclaim-order.action.ts`
- Accepts `orderId: string`; uses `requireAuth` + `requireStoreAccess` to validate the caller has store access
- Data layer: `unclaimOrderData(orderId, storeId)` — Prisma `updateOne` where `{ id: orderId, storeId }` setting `userId: null` (storeId scope prevents cross-store tampering)
- Revalidates the order detail path after the update
- Exposed as a single button or dropdown item in `OrderDetailContent` (within `features/sales/components/order-detail/`); no audit log
- File for data function: `features/sales/data/unclaim-order.data.ts`

## Visual Design

No visual assets provided.

## Existing Code to Leverage

**`claimAnonymousOrdersByEmailData` + `claimAnonymousOrdersAction`**
- Existing updateMany (email + userId=null) covers the "Vincular todos" path unchanged
- Update the redirect target in `claimAnonymousOrdersAction` from `/dashboard` to `/${locale}/my-orders?claimed=${count}`
- Mirror the fire-and-forget email pattern in the new `claimSelectedOrdersAction`

**`getBuyerOrdersData` and `StorefrontOrderCard`**
- `getBuyerOrdersData` Prisma select shape is the template for `getClaimableOrdersByEmailData` — swap `{ userId, storeId }` filter for `{ userId: null, customerEmail: email }` and add `store { name }` to the select
- `StorefrontOrderCard` card layout and number-padding logic is the template for `ClaimableOrderCard` — omit WhatsApp URL construction and "Ver pedido" button, add an optional checkbox slot

**`PostCheckoutBanner`**
- X dismiss button pattern, local state dismiss (no localStorage for the claim banner), `rounded-lg border bg-card p-4` card shell, and `flex-col gap-3 sm:flex-row sm:items-center sm:justify-between` layout are directly reusable for `ClaimedOrdersBanner`

**`BuyerOrdersContainer` + `BuyerOrdersList`**
- Server container that calls an action and handles error/empty/list states is the template for the global My Orders page container — adapt to call `getGlobalBuyerOrdersAction` and use `GlobalBuyerOrder[]` type
- Pagination ("Cargar más") pattern from `BuyerOrdersList` can be reused if the global list is paginated

**`cancelOrderAction` + `cancelOrderService` pattern (sales feature)**
- `requireAuth` + `requireStoreAccess` + `actionWrapper` chain used in cancel-order is the exact pattern to follow for `unclaimOrderAction` — reference it for RBAC gating and store-scoped data access

## Out of Scope

- Auto-claim fast-path (single order within 24 hours) — always show the list
- Flagging rejected orders or logging rejection events to store owners
- Audit trail or history log for claim / unclaim events
- Bulk unclaim, email-based filtering, or full admin recovery flow (deferred to `feature/order-claim-admin-recovery`)
- Admin notifications triggered by unclaim action
- StoreCustomer model integration
- Persistent localStorage dismiss state for the success banner
- Marking unchosen orders so they don't reappear on future logins (they remain with `userId = null` and will resurface)
- Pagination on the claim page order list (show all claimable orders without pagination — count is expected to be small)
