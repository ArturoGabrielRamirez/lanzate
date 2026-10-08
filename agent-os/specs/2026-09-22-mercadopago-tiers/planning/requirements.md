# Spec Requirements: mercadopago-tiers

## Initial Description

Connect the existing billing infrastructure (features/billing, features/subscriptions) with a complete plan/subscription UI. Includes:

1. Page /profile/billing with current subscription status, payment history with invoices, and upgrade button — components already exist (subscription-status-card, billing-history-table, subscription-upgrade-button) but the page is currently "coming soon".
2. Page /profile/billing/my-plan with visual comparison of FREE/PRO/ENTERPRISE plans and upgrade CTA.
3. Upgrade flow: calls create-subscription-checkout.action (already exists), redirects to MercadoPago PreApproval, existing webhook updates accountType in DB.
4. Limit guards already implemented in services — only missing UI for "limit reached, upgrade" in relevant places.
5. Account limits in accountLimits.constants.ts already updated on this branch: FREE(1 store/50 products/2 branches/3 employees), PRO(3/2000/10/20), ENTERPRISE(10/20000/50/100).

## Requirements Discussion

### First Round Questions

**Q1:** Should we include the Prisma migration to add a `pendingAccountType` field to the Subscription model, so the webhook knows which plan to promote the user to when a payment is confirmed — or treat the accountType upgrade as a separate backend task?

**Answer:** Yes, include the Prisma migration to add `pendingAccountType` field and fix the full upgrade flow. It is necessary to avoid silent failures. The webhook currently updates subscription status/date but never promotes accountType — this is the core bug that must be fixed in this branch.

**Q2:** The /profile/billing/my-plan plan comparison page — what should it show: only technical limits (stores, products, branches, employees, AI calls) or also business/qualitative features like "Soporte prioritario" for ENTERPRISE? And should it be a table, or a 3-column card layout?

**Answer:** Show BOTH technical limits and business features ("Soporte prioritario" for ENTERPRISE). Use a 3-column card grid layout, one column per plan.

**Q3:** Should FREE-tier users visiting /profile/billing see the plan comparison with upgrade CTA directly (not coming soon)? And what should billing history show for users with no payments?

**Answer:** Yes — FREE users should see the plan comparison with upgrade CTA directly on /profile/billing, not a coming-soon placeholder. Billing history should show an empty state with message "no payments yet" (not an error, not coming soon).

**Q4:** For UI limit gates on products, branches, and employee invitations — should we follow the same pattern as CreateStoreButtonGate (disabled button + tooltip explaining the limit) or use a different approach such as inline banners?

**Answer:** Use the same pattern as CreateStoreButtonGate: disabled button + tooltip. Keep conventions consistent across the entire app.

**Q5:** After MercadoPago redirects the user back to the app (back_url), what should the UX be? Currently the back_url is set to `/profile`. Should we show the user a specific status screen?

**Answer:** Show a banner/alert on the billing page saying "procesando tu suscripción" with status (processing / confirmed / failed) based on URL params that MercadoPago appends on return. Show whether the payment succeeded or not. This means updating back_url to point to /profile/billing with query params, and reading those params to render the appropriate banner.

**Q6:** Are trial periods, promo codes, annual billing, or email confirmations on plan change in scope?

**Answer:** Trial periods, promo codes, and annual billing are OUT of scope. Email confirmation on plan change is also out of scope, but could be a stretch goal if time permits — treat it as optional and non-blocking.

**Q7:** Are there any design mockups, wireframes, or similar existing features to reference?

**Answer:** No visual assets. Follow the app's existing style. The colleague has been updating the dashboard/sidebar layout — check features/dashboard/ components for the latest patterns before defining UI structure.

### Existing Code to Reference

**Similar Features Identified:**
- Feature: CreateStoreButtonGate - Path: `features/stores/components/create-store-button-gate.tsx` — pattern for disabled button + tooltip when limit is reached. Gate types at `features/stores/types/gate.ts`.
- Feature: BillingHistoryTable, BillingFilters, BillingPageHeader, MembershipSummaryCard, PaymentStatusBadge, SubscriptionStatusCard, SubscriptionUpgradeButton - Path: `features/billing/components/` — all existing billing UI components to be composed (not rewritten) on the new pages.
- Feature: createSubscriptionCheckoutAction - Path: `features/billing/actions/create-subscription-checkout.action.ts` — already creates MercadoPago PreApproval and returns init_point URL. SubscriptionUpgradeButton already calls this.
- Feature: handleSubscriptionPreapprovalUpdated service - Path: `features/billing/services/handle-subscription-preapproval-updated.service.ts` — webhook service that currently updates status/date but does NOT update accountType. Must be extended to read pendingAccountType and promote it on AUTHORIZED status.
- Feature: handle-payment-created, handle-payment-updated services - Path: `features/billing/services/` — remaining webhook services for payment lifecycle.
- Feature: Webhook entry point - Path: `app/api/mercadopago/route.ts` — existing IPN endpoint.
- Feature: ACCOUNT_LIMITS, PLAN_CONFIG, PLAN_HIERARCHY, canUpgradeTo, hasReachedStoreLimit - Path: `features/subscriptions/config/` — centralized plan configuration already updated in this branch.
- Feature: Dashboard components - Path: `features/dashboard/components/` — reference for latest layout/sidebar patterns (colleague has been updating these).
- Feature: Prisma Subscription model - Path: `prisma/schema.prisma` (model at line 383) — current fields: id, userId, accountType, mercadopagoPreapprovalId, status, nextBillingDate. Needs new field: pendingAccountType.

### Follow-up Questions

No follow-up questions were needed.

## Visual Assets

### Files Provided:
No visual assets provided.

### Visual Insights:
No visual assets to analyze. UI must follow existing app patterns, specifically:
- features/dashboard/components/ for layout/sidebar conventions
- features/billing/components/ for existing billing UI patterns
- features/stores/components/create-store-button-gate.tsx for limit gate pattern

## Requirements Summary

### Functional Requirements

**Backend Fix — pendingAccountType upgrade flow:**
- Add `pendingAccountType AccountType? @map("pending_account_type")` field to `Subscription` model in `prisma/schema.prisma`
- Create Prisma migration for this field
- Modify `createSubscriptionCheckout` service (or the action that calls it) to write `pendingAccountType` on the Subscription record when creating a PreApproval checkout
- Modify `handleSubscriptionPreapprovalUpdated` service: when status becomes AUTHORIZED, read `pendingAccountType` from the subscription and promote it to `accountType`, then clear `pendingAccountType`
- This closes the silent failure bug where a user pays but their plan never upgrades

**Page: /profile/billing (billing history)**
- FREE users: do not show coming-soon. Show the plan comparison section (or a summary of their FREE plan) with upgrade CTA, plus empty payment history with "no payments yet" message
- PRO/ENTERPRISE users: show current plan status summary (reuse SubscriptionStatusCard or MembershipSummaryCard) plus paginated payment history (reuse BillingHistoryTable + BillingFilters)
- Payment history empty state: friendly "no payments yet" message, not an error
- Post-payment return banner: read MercadoPago URL params on return (collection_status, external_reference, payment_type, etc.) and show a dismissible banner:
  - "approved" → success banner: subscription confirmed
  - "pending" / "in_process" → info banner: procesando tu suscripción, please wait
  - "rejected" / "failure" → error banner: payment failed, try again
  - Update back_url in createSubscriptionCheckout to point to `/profile/billing` (with locale prefix if needed)

**Page: /profile/billing/my-plan (plan comparison)**
- Replace the current StoreComingSoon placeholder
- 3-column card grid, one card per plan: FREE / PRO / ENTERPRISE
- Each card shows:
  - Plan name and monthly price (ARS, from PLAN_CONFIG)
  - Technical limits: stores, products per store, branches per store, employees per store, AI calls per month
  - Business features: "Soporte prioritario" badge/check for ENTERPRISE (and potentially PRO if applicable)
  - CTA button: "Plan actual" (disabled/highlighted) for current plan, SubscriptionUpgradeButton for upgradeable plans, nothing (or "Contactar" placeholder) for downgrades
- Reuse ACCOUNT_LIMITS and PLAN_CONFIG constants — do not hardcode values
- Responsive: stack to 1 column on mobile

**UI Limit Gates (disabled button + tooltip pattern):**
- Product creation: when productsPerStore limit is reached, disable the "Add product" button and show tooltip with upgrade message
- Branch creation: when branchesPerStore limit is reached, disable the "Add branch" button and show tooltip
- Employee invitation: when employeesPerStore limit is reached, disable the "Invite employee" button/trigger in invite-employee-dialog area and show tooltip
- All gates follow the exact same pattern as `CreateStoreButtonGate`: Tooltip > TooltipTrigger > span(tabIndex=0, cursor-not-allowed) > DisabledButton, TooltipContent with upgrade message
- Gate components live in their respective feature folders following the existing naming: e.g. `features/products/components/add-product-button-gate.tsx`, `features/branches/components/add-branch-button-gate.tsx`, `features/employees/components/invite-employee-button-gate.tsx`

**Subscription status card and page integration:**
- /profile/billing/my-plan should surface the full plan comparison grid (new PlanComparisonGrid component), not just the SubscriptionStatusCard
- SubscriptionStatusCard can remain in the sidebar or profile summary context where it currently lives
- Both pages must work without a subscription record existing (FREE users who never went through checkout have no Subscription row — handle gracefully with DEFAULT_ACCOUNT_TYPE = FREE)

### Reusability Opportunities

- Compose existing `BillingHistoryTable`, `BillingFilters`, `BillingPageHeader` on /profile/billing — do not rewrite
- Compose existing `SubscriptionUpgradeButton` on the plan comparison cards — do not rewrite
- Compose existing `SubscriptionStatusCard` or `MembershipSummaryCard` for plan summary
- Reuse `ACCOUNT_LIMITS` and `PLAN_CONFIG` from `features/subscriptions/config/` as single source of truth on plan comparison page
- Clone the `CreateStoreButtonGate` pattern verbatim for all new gate components
- Reuse `requireAuth` from `features/auth/utils` on all new server pages
- Check `features/dashboard/components/` for latest sidebar/layout patterns before building new page structures

### Scope Boundaries

**In Scope:**
- Prisma migration: add `pendingAccountType` to Subscription model
- Fix webhook service to promote `pendingAccountType` to `accountType` on AUTHORIZED
- Fix `createSubscriptionCheckout` (or its caller) to persist `pendingAccountType` before redirect
- /profile/billing page: replace coming-soon with functional billing history + plan summary + post-payment status banner
- /profile/billing/my-plan page: replace coming-soon with 3-column plan comparison grid
- Limit gate UI: products, branches, employee invitation (disabled button + tooltip)
- back_url update to /profile/billing (with query params for post-payment feedback)

**Out of Scope:**
- Subscription cancellation or downgrade flow
- Trial periods
- Promo codes / discount codes
- Annual billing option
- Email notifications on plan change (stretch goal only, non-blocking)
- Advanced billing portal (PDF invoice customization, AFIP integration)
- Push notifications for payment events
- Customer-facing plan selection (this is admin/merchant only)

### Technical Considerations

- MercadoPago PreApproval (subscriptions) SDK already configured; ACCESS_TOKEN and APP_ID already set in environment
- MercadoPago MCP server (`mcp__mercadopago__authenticate`) is available in this session for API exploration
- Webhook entry: `app/api/mercadopago/route.ts` — no new route needed, extend existing handler
- MercadoPago appends these params on back_url redirect: `collection_id`, `collection_status`, `external_reference`, `payment_type`, `merchant_order_id`, `preference_id`, `site_id`, `processing_mode`, `merchant_account_id` — read `collection_status` to determine banner type
- All new server actions must use `actionWrapper` for consistent error handling
- All input validation must use Yup schemas
- Internationalization: all user-facing strings in `messages/[locale].json` (es/en), consumed via `next-intl`
- Tailwind CSS v4 + Radix UI — no custom CSS, no inline styles, no palette changes
- Functions only, no classes anywhere
- Import aliases: always `@/` — no relative imports
- File naming: kebab-case, suffix by type (`.action.ts`, `.service.ts`, `.data.ts`, `.schema.ts`)
- Prisma: use parameterized queries via Prisma ORM, never raw SQL unless necessary
- The `pendingAccountType` field is nullable (`AccountType?`) — it is null when no upgrade is in progress
