# Specification: MercadoPago Tiers — Subscription Upgrade Flow & Plan UI

## Goal

Fix the silent upgrade failure bug in the MercadoPago PreApproval flow (pendingAccountType never persisted, accountType never promoted on webhook), then surface a complete billing UI: a functional /profile/billing page and a 3-column /profile/billing/my-plan comparison grid, plus limit gates on products, branches, and employee invitation.

## User Stories

- As a FREE user, I want to see a clear plan comparison and upgrade button so I can subscribe to PRO or ENTERPRISE.
- As a PRO or ENTERPRISE user, I want to see my active subscription status and full payment history on the billing page.
- As any plan user, I want to see a banner after returning from MercadoPago telling me whether my payment succeeded, is processing, or failed.

## Specific Requirements

**Prisma migration: add pendingAccountType to Subscription**
- Add nullable field `pendingAccountType AccountType? @map("pending_account_type")` to the `Subscription` model in `prisma/schema.prisma`, between `nextBillingDate` and `createdAt`
- Create a Prisma migration file via `prisma migrate dev` naming it `add_pending_account_type_to_subscriptions`
- The field is `null` when no upgrade is in progress; set when checkout is created; cleared once promoted

**Fix: createSubscriptionCheckout service persists preapprovalId and pendingAccountType**
- After `preApproval.create()` succeeds, upsert the user's `Subscription` record: set `mercadopagoPreapprovalId` to the new PreApproval ID and `pendingAccountType` to `targetPlan`
- Use `prisma.subscription.upsert` keyed on `userId`, creating a new record with `accountType: FREE` if none exists
- Update the `back_url` value from `${APP_URL}/profile` to `${APP_URL}/${locale}/profile/billing` — use the `NEXT_PUBLIC_APP_URL` env var and accept `locale` as a parameter passed from the action
- The action (`create-subscription-checkout.action.ts`) must pass `locale` obtained via `headers()` + `next-intl/server` to the service

**Fix: updateSubscriptionMercadopagoData data function supports accountType promotion**
- Add optional fields `accountType?: AccountType` and `pendingAccountType?: AccountType | null` to the `MercadopagoSubscriptionData` input type in `features/billing/types/billing.ts`
- Update `updateSubscriptionMercadopago.data.ts` to include these fields in the Prisma `update` call when provided (use spread/conditional data)

**Fix: handleSubscriptionPreapprovalUpdated service promotes accountType on AUTHORIZED**
- After `mapMercadoPagoSubscriptionStatus()` returns the new status, check if `newStatus === 'AUTHORIZED'`
- If so, pass `accountType: subscription.pendingAccountType` and `pendingAccountType: null` when calling `updateSubscriptionMercadopagoData`
- Also call `createPlanChangeLogData` to log the plan promotion (initiator: `SYSTEM`, fromPlan: `subscription.accountType`, toPlan: `subscription.pendingAccountType`)
- Handle null `pendingAccountType` gracefully: if AUTHORIZED but `pendingAccountType` is null, log a warning and skip promotion without throwing

**Page: /profile/billing (billing history)**
- Replace the current `StoreComingSoon` for missing subscriptions: render `MembershipSummaryCard` with a synthesized FREE status object (`planType: FREE, status: PENDING, nextBillingDate: null, mercadopagoId: null`) plus `BillingHistoryTable` with empty payments array and `BillingFilters` hidden
- When a subscription exists, render `MembershipSummaryCard` (plan + status) above `BillingFilters` + `BillingHistoryTable` — reuse the existing `getBillingHistoryAction` call
- Add a new client component `PostPaymentBanner` that reads `useSearchParams()` for `collection_status`; renders a dismissible Shadcn `Alert` with variant `default` (processing), `success` (approved), or `destructive` (rejected/failure); renders nothing if the param is absent
- Render `PostPaymentBanner` at the top of the page above `BillingPageHeader`; it is a client component, the page itself remains a server component
- Empty payments state: pass a translated `emptyMessage` to `BillingHistoryTable`; no error, no coming-soon

**Page: /profile/billing/my-plan (plan comparison grid)**
- Replace the current `SubscriptionStatusCard`-only page with a new `PlanComparisonGrid` server component
- `PlanComparisonGrid` renders a responsive 3-column CSS grid (1 col on mobile via Tailwind `grid-cols-1 md:grid-cols-3`), one `PlanCard` per plan: FREE / PRO / ENTERPRISE
- Each `PlanCard` shows: plan display name (from `getPlanDisplayName` + translations), monthly price formatted as ARS from `getPlanPrice`, all six limits from `ACCOUNT_LIMITS` (stores, productsPerStore, branchesPerStore, employeesPerStore, aiCallsPerMonth, aiTokensPerMonth), a "Soporte prioritario" feature row present only for ENTERPRISE, and a CTA area
- CTA area logic: current plan → disabled Badge "Plan actual"; upgradeable plan → `SubscriptionUpgradeButton` with correct `currentPlan`/`targetPlan`; lower plan → no CTA (current plan is already higher)
- Pass current `accountType` down from the server page to `PlanComparisonGrid`; fall back to `DEFAULT_ACCOUNT_TYPE` if no subscription record exists
- Page must call `requireAuth` and `getSubscriptionByUserEmailData`; handle missing subscription gracefully with the default

**UI gate: AddProductButtonGate**
- Create `features/products/components/add-product-button-gate.tsx` following the exact `CreateStoreButtonGate` pattern
- Props type in `features/products/types/gate.ts`: `currentProductCount: number`, `accountType: AccountType`, optional `className`
- Use `hasReachedProductsPerStoreLimit` from `@/features/subscriptions/config` for limit check
- Tooltip message keys: `product.create.upgradeTooltip.free` and `product.create.upgradeTooltip.pro`
- Wrap the existing "Add product" trigger button (identified in `features/products/components/create-form/`) in the gate; disable and tooltip when limit reached

**UI gate: AddBranchButtonGate**
- Create `features/branches/components/add-branch-button-gate.tsx` following the exact `CreateStoreButtonGate` pattern
- Props type in `features/branches/types/gate.ts`: `currentBranchCount: number`, `accountType: AccountType`, optional `className`
- Use `hasReachedBranchesPerStoreLimit` from `@/features/subscriptions/config`
- Tooltip message keys: `branch.create.upgradeTooltip.free` and `branch.create.upgradeTooltip.pro`

**UI gate: InviteEmployeeButtonGate**
- Create `features/employees/components/invite-employee-button-gate.tsx` following the exact `CreateStoreButtonGate` pattern
- Props type in `features/employees/types/gate.ts`: `currentEmployeeCount: number` (active + pending combined), `accountType: AccountType`, optional `className`
- Use `hasReachedEmployeesPerStoreLimit` from `@/features/subscriptions/config`
- Tooltip message keys: `employees.invite.upgradeTooltip.free` and `employees.invite.upgradeTooltip.pro`
- Wrap the `InviteEmployeeDialog` trigger button (in `invite-employee-dialog.tsx` or its caller in `employees-page-content.tsx`)

**Internationalization: all new keys in messages/es.json and messages/en.json**
- Add keys under `billing.postPaymentBanner`: `processing.title`, `processing.description`, `approved.title`, `approved.description`, `rejected.title`, `rejected.description`, `dismiss`
- Add keys under `billing.planComparison`: `currentPlanBadge`, `limitRows` for each limit (stores, productsPerStore, branchesPerStore, employeesPerStore, aiCallsPerMonth), `prioritySupportFeature`, `free` (pricing label), section title/subtitle
- Add keys under `product.create.upgradeTooltip`, `branch.create.upgradeTooltip`, `employees.invite.upgradeTooltip` with `.free` and `.pro` variants
- All strings bilingual (es + en); no hardcoded user-facing text in component files

## Visual Design

No visual assets provided. Follow these existing patterns:
- Billing page: follow the layout already established in `BillingPageHeader` + card-wrapped content sections with `rounded-lg border border-border bg-card p-6 shadow-sm`
- Plan comparison grid: 3-column card layout matching existing `Card` / `CardHeader` / `CardContent` patterns from `features/shadcn/components/ui/card`
- PostPaymentBanner: Shadcn `Alert` component (`features/shadcn/components/ui/alert`) with appropriate variant; include an `X` dismiss button using `useState`
- Limit gate tooltips: match `CreateStoreButtonGate` exactly — `Tooltip > TooltipTrigger > span(tabIndex=0 cursor-not-allowed) > DisabledButton, TooltipContent > p`

## Existing Code to Leverage

**`features/stores/components/create-store-button-gate.tsx` + `features/stores/types/gate.ts`**
- Defines the exact disabled-button + tooltip gate pattern to clone for product, branch, and employee gates
- Uses `Tooltip / TooltipTrigger / TooltipContent` from Shadcn, `ACCOUNT_TYPES` from subscriptions config, and a `hasReachedXLimit` util
- Clone the component structure verbatim for all three new gate components; only swap the limit function, tooltip keys, and wrapped button

**`features/billing/components/` (all existing billing UI)**
- `BillingHistoryTable`, `BillingFilters`, `BillingPageHeader`, `MembershipSummaryCard`, `PaymentStatusBadge`, `SubscriptionStatusCard`, `SubscriptionUpgradeButton` must be composed, not rewritten
- `SubscriptionUpgradeButton` already handles loading state, toast feedback, and MP redirect; use it inside `PlanCard` CTA area
- `MembershipSummaryCard` is the compact plan+status card to show on the billing history page top section

**`features/subscriptions/config/` (ACCOUNT_LIMITS, PLAN_CONFIG, utils)**
- `ACCOUNT_LIMITS` is the single source of truth for all numeric limits displayed in `PlanComparisonGrid`
- `PLAN_CONFIG` provides price, currency, and i18n keys for each plan card
- `hasReachedProductsPerStoreLimit`, `hasReachedBranchesPerStoreLimit`, `hasReachedEmployeesPerStoreLimit` are the limit-check functions for the three new gates
- `canUpgradeTo`, `DEFAULT_ACCOUNT_TYPE`, `isFreePlan`, `isEnterprisePlan` are available for CTA logic in `PlanCard`

**`features/billing/services/create-subscription-checkout.service.ts`**
- The service creates the MercadoPago PreApproval but currently never persists `mercadopagoPreapprovalId` or `pendingAccountType` to the DB — this is the root cause of the silent failure
- Extend this service (not the action) to upsert the Subscription record with those two fields immediately after `preApproval.create()` succeeds

**`features/billing/services/handle-subscription-preapproval-updated.service.ts`**
- Currently updates status and billing date but never promotes `accountType`
- Extend to read `subscription.pendingAccountType` and write it to `accountType` via `updateSubscriptionMercadopagoData` when status becomes `AUTHORIZED`; also clear `pendingAccountType` to null and write a `PlanChangeLog` entry

## Out of Scope

- Subscription cancellation or downgrade flow
- Trial periods
- Promo codes or discount codes
- Annual billing option
- Email notifications on plan change
- Advanced billing portal (PDF invoice customization, AFIP integration)
- Push notifications for payment events
- Refunds or partial payment handling
- Customer-facing public plan selection page (this is admin/merchant profile only)
- Billing page pagination beyond what `getBillingHistoryAction` already supports
