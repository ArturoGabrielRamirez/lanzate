# Task Breakdown: MercadoPago Tiers — Subscription Upgrade Flow & Plan UI

## Overview

Total Task Groups: 6
Key dependency chain: Database Migration → Backend Fixes → UI (pages + gates in parallel) → Test Review

---

## Task List

### Database Layer

#### Task Group 1: Prisma Migration — pendingAccountType
**Dependencies:** None

- [x] 1.0 Add `pendingAccountType` field to Subscription model
  - [x] 1.1 Write 2 focused tests for the new field
    - Test: Subscription record can be created with `pendingAccountType` set to a valid `AccountType`
    - Test: Subscription record can be created with `pendingAccountType` as null (default state)
    - Place in `__tests__/features/billing/data-layer.test.ts` (extend existing file)
  - [x] 1.2 Add the field to `prisma/schema.prisma`
    - Open `prisma/schema.prisma`, locate the `Subscription` model (around line 383)
    - Add between `nextBillingDate` and `createdAt`:
      `pendingAccountType AccountType? @map("pending_account_type")`
    - Field is nullable — it is `null` when no upgrade is in progress
  - [x] 1.3 Run Prisma migration
    - Execute: `bunx prisma migrate dev --name add_pending_account_type_to_subscriptions`
    - Verify the migration file is generated under `prisma/migrations/`
    - Verify the Prisma client is regenerated and `Subscription` type now includes `pendingAccountType`
  - [x] 1.4 Verify Prisma client output
    - Confirm `@prisma/client` now exposes `pendingAccountType` on the `Subscription` type (TypeScript should infer it without errors)
    - Run `bun typecheck` (or equivalent) to confirm no type errors introduced
  - [x] 1.5 Ensure database layer tests pass
    - Run only the 2 tests written in 1.1
    - Confirm migration runs cleanly on local database

**Acceptance Criteria:**
- `pendingAccountType AccountType?` field exists in `prisma/schema.prisma` with correct `@map` annotation
- Migration file created under `prisma/migrations/` with name containing `add_pending_account_type_to_subscriptions`
- Prisma client regenerated; TypeScript sees `pendingAccountType` on `Subscription` without errors
- The 2 tests from 1.1 pass

---

### Backend Layer

#### Task Group 2: Backend Service Fixes — Upgrade Flow
**Dependencies:** Task Group 1

- [x] 2.0 Fix the silent upgrade failure across three files
  - [x] 2.1 Write 4 focused tests for backend upgrade flow
    - Test: `updateSubscriptionMercadopagoData` accepts and persists `accountType` when provided
    - Test: `updateSubscriptionMercadopagoData` accepts and clears `pendingAccountType` when set to `null`
    - Test: `handleSubscriptionPreapprovalUpdated` promotes `accountType` and clears `pendingAccountType` when status is `AUTHORIZED`
    - Test: `handleSubscriptionPreapprovalUpdated` logs a warning and skips promotion when status is `AUTHORIZED` but `pendingAccountType` is null
    - Place in `__tests__/features/billing/webhook-handler.test.ts` (extend existing file)
  - [x] 2.2 Extend `MercadopagoSubscriptionData` type in `features/billing/types/billing.ts`
    - Add optional fields to the `MercadopagoSubscriptionData` input type:
      `accountType?: AccountType`
      `pendingAccountType?: AccountType | null`
    - Import `AccountType` from `@prisma/client` if not already imported
  - [x] 2.3 Update `features/billing/data/updateSubscriptionMercadopago.data.ts`
    - Accept the extended `MercadopagoSubscriptionData` (which now includes the two new optional fields)
    - Add both fields to the Prisma `update` data object using conditional spread:
      only include `accountType` in the update payload when it is provided (not `undefined`)
      only include `pendingAccountType` in the update payload when it is provided (not `undefined`) — allow explicit `null` to clear the field
  - [x] 2.4 Fix `features/billing/services/create-subscription-checkout.service.ts`
    - Add `locale: string` as a parameter to the service function signature
    - After `preApproval.create()` succeeds, immediately upsert the `Subscription` record:
      - Use `prisma.subscription.upsert` keyed on `{ where: { userId }, create: { userId, accountType: FREE, mercadopagoPreapprovalId: <newId>, pendingAccountType: targetPlan }, update: { mercadopagoPreapprovalId: <newId>, pendingAccountType: targetPlan } }`
      - Import `prisma` from `@/lib/prisma`
    - Update `back_url` from `${APP_URL}/profile` to `` `${process.env.NEXT_PUBLIC_APP_URL}/${locale}/profile/billing` ``
  - [x] 2.5 Update `features/billing/actions/create-subscription-checkout.action.ts`
    - Obtain `locale` via `getLocale()` from `next-intl/server` (already available in the project)
    - Pass `locale` as an argument to the `createSubscriptionCheckoutService` call
  - [x] 2.6 Fix `features/billing/services/handle-subscription-preapproval-updated.service.ts`
    - After `mapMercadoPagoSubscriptionStatus()` determines `newStatus`:
      - If `newStatus === 'AUTHORIZED'`:
        - If `subscription.pendingAccountType` is null: log a warning (`console.warn`) and skip promotion (do not throw)
        - If `subscription.pendingAccountType` is set: call `updateSubscriptionMercadopagoData` with `accountType: subscription.pendingAccountType` and `pendingAccountType: null` in addition to existing fields
        - Call `createPlanChangeLogData` with `{ initiator: 'SYSTEM', fromPlan: subscription.accountType, toPlan: subscription.pendingAccountType }` (import from `@/features/billing/data`)
  - [x] 2.7 Ensure backend service tests pass
    - Run only the 4 tests written in 2.1
    - Verify TypeScript compiles without errors after changes to billing.ts types

**Acceptance Criteria:**
- `MercadopagoSubscriptionData` type includes optional `accountType` and `pendingAccountType` fields
- `updateSubscriptionMercadopago.data.ts` conditionally writes both fields when provided
- `createSubscriptionCheckout` service upserts the Subscription with `mercadopagoPreapprovalId` and `pendingAccountType` after PreApproval creation
- `back_url` now points to `/${locale}/profile/billing`
- `handleSubscriptionPreapprovalUpdated` promotes `accountType` and clears `pendingAccountType` on `AUTHORIZED`
- Warning logged (no throw) when `AUTHORIZED` arrives but `pendingAccountType` is null
- The 4 tests from 2.1 pass

---

### Frontend — Billing History Page

#### Task Group 3: /profile/billing Page Rebuild
**Dependencies:** Task Group 2

- [x] 3.0 Replace coming-soon with functional billing history page
  - [x] 3.1 Write 3 focused tests for billing history page behavior
    - Test: `PostPaymentBanner` renders success alert when `collection_status=approved`
    - Test: `PostPaymentBanner` renders info/processing alert when `collection_status=pending`
    - Test: `PostPaymentBanner` renders nothing when `collection_status` param is absent
    - Place in `__tests__/features/billing/components/` (create file `post-payment-banner.test.tsx`)
  - [x] 3.2 Add i18n keys for `PostPaymentBanner` to `messages/es.json` and `messages/en.json`
    - Under `billing.postPaymentBanner`:
      - `processing.title`, `processing.description`
      - `approved.title`, `approved.description`
      - `rejected.title`, `rejected.description`
      - `dismiss`
    - Add empty payment history message: `billing.history.emptyMessage` in both locale files
  - [x] 3.3 Create `features/billing/components/post-payment-banner.tsx`
    - Mark `"use client"` at the top
    - Use `useSearchParams()` from `next/navigation` to read `collection_status`
    - If param is absent, return `null`
    - Map `collection_status` values to Shadcn `Alert` variants:
      - `"approved"` → `variant="default"` with a success-style treatment (or `variant` if Shadcn supports success)
      - `"pending"` / `"in_process"` → `variant="default"`
      - `"rejected"` / `"failure"` / any other → `variant="destructive"`
    - Include a dismiss button using `useState<boolean>` (hidden when dismissed)
    - Use `useTranslations("billing.postPaymentBanner")` for all strings
    - Import `Alert`, `AlertTitle`, `AlertDescription` from `@/features/shadcn/components/ui/alert`
    - Export from `features/billing/components/index.ts`
  - [x] 3.4 Update `app/[locale]/(private)/profile/billing/page.tsx`
    - Remove `StoreComingSoon` render for users without a subscription
    - For users without a subscription: render `MembershipSummaryCard` with a synthesized FREE status object (`planType: FREE, status: PENDING, nextBillingDate: null, mercadopagoId: null`) and `BillingHistoryTable` with an empty `payments` array and a translated `emptyMessage` prop; hide `BillingFilters`
    - For users with a subscription: render `MembershipSummaryCard` above `BillingFilters` + `BillingHistoryTable` (reuse existing `getBillingHistoryAction` call)
    - Add `<PostPaymentBanner />` at the very top of the page output, above `BillingPageHeader`
    - Since `PostPaymentBanner` is a client component, wrap it in `<Suspense fallback={null}>` if needed by Next.js `useSearchParams` requirements
    - Pass translated `emptyMessage` to `BillingHistoryTable` via a `getTranslations("billing.history")` call in the server component
  - [x] 3.5 Ensure billing history page tests pass
    - Run only the 3 tests written in 3.1

**Acceptance Criteria:**
- `PostPaymentBanner` renders the correct Shadcn `Alert` variant for each `collection_status` value
- `PostPaymentBanner` is dismissible and renders nothing when the param is absent
- FREE users see `MembershipSummaryCard` (not coming-soon) plus empty payment history with translated message
- PRO/ENTERPRISE users see `MembershipSummaryCard` + `BillingFilters` + `BillingHistoryTable`
- All user-facing strings come from `messages/es.json` and `messages/en.json`
- The 3 tests from 3.1 pass

---

### Frontend — My Plan Comparison Page

#### Task Group 4: /profile/billing/my-plan Page Rebuild
**Dependencies:** Task Group 2

- [x] 4.0 Replace coming-soon with 3-column plan comparison grid
  - [x] 4.1 Write 3 focused tests for plan comparison components
    - Test: `PlanCard` renders a disabled "Plan actual" badge when it is the user's current plan
    - Test: `PlanCard` renders a `SubscriptionUpgradeButton` when the plan is upgradeable from the user's current plan
    - Test: `PlanCard` renders no CTA when the plan is lower than the user's current plan
    - Place in `__tests__/features/billing/components/` (create file `plan-comparison-grid.test.tsx`)
  - [x] 4.2 Add i18n keys for plan comparison to `messages/es.json` and `messages/en.json`
    - Under `billing.planComparison`:
      - `title`, `subtitle`
      - `currentPlanBadge`
      - `limitRows.stores`, `limitRows.productsPerStore`, `limitRows.branchesPerStore`, `limitRows.employeesPerStore`, `limitRows.aiCallsPerMonth`, `limitRows.aiTokensPerMonth`
      - `prioritySupportFeature`
      - `free` (price label, e.g. "Gratis" / "Free")
  - [x] 4.3 Create `features/billing/components/plan-card.tsx`
    - Server component (no `"use client"` unless CTA logic requires it; delegate client interactivity to `SubscriptionUpgradeButton`)
    - Props: `plan: AccountType`, `currentAccountType: AccountType`
    - Display plan name using `getPlanDisplayName` (or translate via `billing.planComparison` i18n key) and monthly price from `getPlanPrice` / `PLAN_CONFIG` formatted as ARS
    - Render a limit row for each of the six limits from `ACCOUNT_LIMITS[plan]`: stores, productsPerStore, branchesPerStore, employeesPerStore, aiCallsPerMonth, aiTokensPerMonth — use translated label from `billing.planComparison.limitRows.*`
    - Render "Soporte prioritario" feature row only when `plan === 'ENTERPRISE'` using `billing.planComparison.prioritySupportFeature`
    - CTA area logic using `canUpgradeTo` from `@/features/subscriptions/config`:
      - `plan === currentAccountType` → render a disabled Shadcn `Badge` with text from `billing.planComparison.currentPlanBadge`
      - `canUpgradeTo(currentAccountType, plan)` is true → render `<SubscriptionUpgradeButton currentPlan={currentAccountType} targetPlan={plan} />`
      - Otherwise (plan is lower) → render nothing in CTA area
    - Import `Card`, `CardHeader`, `CardContent` from `@/features/shadcn/components/ui/card`
    - Export from `features/billing/components/index.ts`
  - [x] 4.4 Create `features/billing/components/plan-comparison-grid.tsx`
    - Server component
    - Props: `currentAccountType: AccountType`
    - Render a `div` with Tailwind classes `grid grid-cols-1 md:grid-cols-3 gap-4` (or `gap-6`)
    - Render one `<PlanCard>` per plan in order: FREE, PRO, ENTERPRISE
    - Pass `currentAccountType` down to each `PlanCard`
    - Export from `features/billing/components/index.ts`
  - [x] 4.5 Update `app/[locale]/(private)/profile/billing/my-plan/page.tsx`
    - Remove `StoreComingSoon` (or `SubscriptionStatusCard`-only render)
    - Call `requireAuth` and `getSubscriptionByUserEmailData`
    - Derive `currentAccountType`: if subscription exists use `subscription.accountType`, otherwise use `DEFAULT_ACCOUNT_TYPE` imported from `@/features/subscriptions/config`
    - Render `<PlanComparisonGrid currentAccountType={currentAccountType} />`
    - Keep page as a server component
  - [x] 4.6 Ensure plan comparison page tests pass
    - Run only the 3 tests written in 4.1

**Acceptance Criteria:**
- `PlanComparisonGrid` renders three `PlanCard` components (FREE, PRO, ENTERPRISE)
- Each card shows plan limits sourced from `ACCOUNT_LIMITS` (no hardcoded values)
- ENTERPRISE card shows "Soporte prioritario" row; others do not
- CTA area shows correct state per plan relative to current user plan
- Missing subscription falls back to `DEFAULT_ACCOUNT_TYPE` without error
- Layout is responsive: 1 column on mobile, 3 columns on `md` and above
- All user-facing strings come from locale files
- The 3 tests from 4.1 pass

---

### Frontend — UI Limit Gates

#### Task Group 5: Limit Gate Components
**Dependencies:** Task Group 1 (Prisma types), Task Group 2 (AccountType confirmed stable)

- [x] 5.0 Add disabled-button + tooltip gates for products, branches, and employee invitations
  - [x] 5.1 Write 3 focused tests for gate components
    - Test: `AddProductButtonGate` renders a disabled button with tooltip when the product limit is reached
    - Test: `AddBranchButtonGate` renders the create-branch trigger normally when the branch limit is not reached
    - Test: `InviteEmployeeButtonGate` renders a disabled button with tooltip when the employee limit is reached
    - Place in `__tests__/features/stores/` or `__tests__/features/products/` as appropriate (create new test files per gate)
  - [x] 5.2 Add i18n keys for gate tooltips to `messages/es.json` and `messages/en.json`
    - `product.create.upgradeTooltip.free` and `product.create.upgradeTooltip.pro`
    - `store.createBranch.upgradeTooltip.free` and `store.createBranch.upgradeTooltip.pro`
      (note: branch gates live in `features/stores/` — use the `store` namespace to stay consistent with existing `store.create.*` keys)
    - `employees.invite.upgradeTooltip.free` and `employees.invite.upgradeTooltip.pro`
  - [x] 5.3 Create gate types file for products: `features/products/types/gate.ts`
    - Export `AddProductButtonGateProps` interface:
      `currentProductCount: number`, `accountType: AccountType`, `className?: string`
    - Import `AccountType` from `@prisma/client`
    - Export from `features/products/types/index.ts`
  - [x] 5.4 Create `features/products/components/add-product-button-gate.tsx`
    - Clone the structure of `features/stores/components/create-store-button-gate.tsx` verbatim
    - Replace `hasReachedStoreLimit` with `hasReachedProductsPerStoreLimit` from `@/features/subscriptions/config`
    - Replace `CreateStoreButton` with the existing "Add product" trigger button found in `features/products/components/create-form/` (the primary button that opens the create product dialog)
    - Use `useTranslations("product.create")` and keys `upgradeTooltip.free` / `upgradeTooltip.pro`
    - Import `AddProductButtonGateProps` from `@/features/products/types/gate`
    - Export from `features/products/components/index.ts`
  - [x] 5.5 Integrate `AddProductButtonGate` in products list page or create-form entry point
    - Locate where the "Add product" button is rendered (likely in `features/products/components/product-list-container.tsx` or a page-level component)
    - Pass `currentProductCount` (count of existing products in the store) and `accountType` from the server-side data fetch down to `AddProductButtonGate`
    - Replace the bare trigger button with `<AddProductButtonGate currentProductCount={...} accountType={...} />`
  - [x] 5.6 Create gate types file for branches: `features/stores/types/` — add `AddBranchButtonGateProps`
    - Add to existing `features/stores/types/gate.ts` (alongside `CreateStoreButtonGateProps`):
      `AddBranchButtonGateProps`: `currentBranchCount: number`, `accountType: AccountType`, `className?: string`
  - [x] 5.7 Create `features/stores/components/add-branch-button-gate.tsx`
    - Clone the structure of `features/stores/components/create-store-button-gate.tsx` verbatim
    - Replace `hasReachedStoreLimit` with `hasReachedBranchesPerStoreLimit` from `@/features/subscriptions/config`
    - Replace `CreateStoreButton` with the existing "Add branch" trigger button from `features/stores/components/create-branch-form/`
    - Use `useTranslations("store.createBranch")` and keys `upgradeTooltip.free` / `upgradeTooltip.pro`
    - Import `AddBranchButtonGateProps` from `@/features/stores/types/gate`
    - Export from `features/stores/components/index.ts`
    - Note: branches live in `features/stores/`, not a separate `features/branches/` folder
  - [x] 5.8 Integrate `AddBranchButtonGate` in the branch list or store detail page
    - Locate where the "Add branch" button or dialog trigger is rendered (likely in a store detail page component)
    - Pass `currentBranchCount` and `accountType` from server-side data
    - Replace the bare trigger with `<AddBranchButtonGate currentBranchCount={...} accountType={...} />`
  - [x] 5.9 Create gate types file for employees: `features/employees/types/gate.ts`
    - Export `InviteEmployeeButtonGateProps` interface:
      `currentEmployeeCount: number` (active + pending combined), `accountType: AccountType`, `className?: string`
    - Import `AccountType` from `@prisma/client`
    - Export from `features/employees/types/index.ts`
  - [x] 5.10 Create `features/employees/components/invite-employee-button-gate.tsx`
    - Clone the structure of `features/stores/components/create-store-button-gate.tsx` verbatim
    - Replace `hasReachedStoreLimit` with `hasReachedEmployeesPerStoreLimit` from `@/features/subscriptions/config`
    - Replace `CreateStoreButton` with the `InviteEmployeeDialog` trigger button (found in `features/employees/components/invite-employee-dialog.tsx` or its caller in `employees-page-content.tsx`)
    - Use `useTranslations("employees.invite")` and keys `upgradeTooltip.free` / `upgradeTooltip.pro`
    - Import `InviteEmployeeButtonGateProps` from `@/features/employees/types/gate`
    - Export from `features/employees/components/index.ts`
  - [x] 5.11 Integrate `InviteEmployeeButtonGate` in the employees page
    - Locate where the invite button is rendered in `features/employees/components/employees-page-content.tsx`
    - Pass `currentEmployeeCount` (active + pending) and `accountType` from server-side data
    - Replace the bare trigger or `InviteEmployeeDialog` wrapper with `<InviteEmployeeButtonGate currentEmployeeCount={...} accountType={...} />`
  - [x] 5.12 Ensure gate component tests pass
    - Run only the 3 tests written in 5.1

**Acceptance Criteria:**
- `AddProductButtonGate` disables the add-product trigger and shows upgrade tooltip when `hasReachedProductsPerStoreLimit` returns true
- `AddBranchButtonGate` disables the add-branch trigger and shows upgrade tooltip when `hasReachedBranchesPerStoreLimit` returns true
- `InviteEmployeeButtonGate` disables the invite trigger and shows upgrade tooltip when `hasReachedEmployeesPerStoreLimit` returns true
- All three gates render normally (no tooltip) when the limit has not been reached
- Tooltip structure matches `CreateStoreButtonGate` exactly: `Tooltip > TooltipTrigger > span(tabIndex=0 cursor-not-allowed) > DisabledButton, TooltipContent > p`
- All tooltip strings come from locale files (no hardcoded text)
- Branch gate is in `features/stores/` (not a non-existent `features/branches/` folder)
- The 3 tests from 5.1 pass

---

### Testing

#### Task Group 6: Test Review & Gap Analysis
**Dependencies:** Task Groups 1–5

- [ ] 6.0 Review existing tests and fill critical gaps only
  - [ ] 6.1 Review tests from Task Groups 1–5
    - Review the 2 tests from Task Group 1 (database migration)
    - Review the 4 tests from Task Group 2 (backend services)
    - Review the 3 tests from Task Group 3 (PostPaymentBanner)
    - Review the 3 tests from Task Group 4 (PlanComparisonGrid)
    - Review the 3 tests from Task Group 5 (gate components)
    - Total existing: approximately 15 tests
  - [ ] 6.2 Analyze critical test coverage gaps for this feature only
    - Identify any untested critical user workflows specific to this spec
    - Focus only on: upgrade checkout flow end-to-end, webhook AUTHORIZED promotion, billing page display for each user plan type
    - Do NOT assess broader application coverage
  - [ ] 6.3 Write up to 8 additional strategic tests to fill critical gaps
    - Prioritize: integration between createSubscriptionCheckout upsert and webhook promotion
    - Prioritize: billing page rendering for FREE users (no subscription record in DB)
    - Prioritize: my-plan page falls back to `DEFAULT_ACCOUNT_TYPE` when no subscription exists
    - Skip edge cases, performance tests, and accessibility tests
    - Maximum 8 new tests total
  - [ ] 6.4 Run all feature-specific tests
    - Run tests from Task Groups 1–5 plus any new tests from 6.3
    - Expected total: approximately 15–23 tests
    - Do NOT run the entire test suite
    - Command example: `bun test __tests__/features/billing/`

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 15–23 tests total)
- Critical upgrade flow is covered end-to-end
- No more than 8 additional tests added in this group
- Testing is focused exclusively on this spec's feature requirements

---

## Execution Order

Recommended implementation sequence:

1. **Task Group 1** — Database Migration (no dependencies; run `prisma migrate dev` before any service changes)
2. **Task Group 2** — Backend Service Fixes (depends on Group 1 for Prisma types)
3. **Task Groups 3 and 4** — Billing History Page + My Plan Page (can be done in parallel; both depend on Group 2 being stable)
4. **Task Group 5** — UI Limit Gates (can be done in parallel with Groups 3/4; depends only on Group 1 for AccountType)
5. **Task Group 6** — Test Review & Gap Analysis (depends on all previous groups being complete)

**Parallelization note:** After Task Groups 1 and 2 are complete, a single implementer can tackle Groups 3, 4, and 5 in any order, or split across sessions, as they share no direct code dependencies with each other.
