# Specification: MercadoPago Account Dashboard

## Goal

Add a dedicated account dashboard page for stores connected to MercadoPago, showing real-time account balance and recent payments received. The page is reached via a new "Ver cuenta" button on the `MercadoPagoConnectCard` (only visible when the connection status is CONNECTED). No sidebar navigation changes are required.

## User Stories

- As a store owner with an active MP connection, I want to see my current available and pending balance so I can monitor my cash flow without leaving Lanzate.
- As a store owner, I want to see my last 20 payments received via MercadoPago so I can quickly check recent transaction activity.
- As a store owner, I want a direct link from the MP connect card to the account dashboard so I can access it without navigating manually.

## Specific Requirements

**New API utility: MP Account Balance**
- Create `features/marketplace/utils/get-mp-account-balance.ts`
- Exports `getMpAccountBalance(accessToken: string): Promise<MpAccountBalance>`
- Makes a direct `fetch` call to `https://api.mercadopago.com/v1/account/balance` with `Authorization: Bearer {accessToken}` header
- Returns a typed `MpAccountBalance` object: `{ available_balance: number; unavailable_balance: number; total_amount: number; currency_id: string }`
- Throws if the response is not ok (MP API error)

**New service: getMpAccountSummaryService**
- Create `features/marketplace/services/get-mp-account-summary.service.ts`
- Signature: `getMpAccountSummaryService(storeId: string): Promise<MpAccountSummary>`
- Internally:
  1. Calls `getStoreMpConnectionData(storeId)` — if no connection or status !== 'CONNECTED', throws `'NO_CONNECTION'`
  2. Decrypts `accessTokenEncrypted` via `decryptToken` (from `token-encryption.ts`)
  3. Calls `getMpAccountBalance(accessToken)` and `new Payment(sellerConfig).search({ options: { sort: 'date_created', criteria: 'desc', limit: 20 } })` in parallel via `Promise.all`
  4. Returns `{ balance: MpAccountBalance; payments: MpPaymentSummary[] }`
- `MpPaymentSummary` is a picked subset of the MP payment search result: `id`, `date_created`, `date_approved`, `status`, `status_detail`, `transaction_amount`, `currency_id`, `payment_type_id`, `payer` (name/email)
- All types live in `features/marketplace/types/marketplace.types.ts`

**New server action: getMpAccountSummaryAction**
- Create `features/marketplace/actions/get-mp-account-summary.action.ts`
- Auth-gated via `requireAuth`, owner-only via `getOwnedStoreByIdData`
- Calls `getMpAccountSummaryService(storeId)` and returns `ServerResponse<MpAccountSummary>`
- Add to `features/marketplace/actions/index.ts`

**New page: /stores/[subdomain]/settings/payments/mp-account**
- File: `app/[locale]/(private)/stores/[subdomain]/settings/payments/mp-account/page.tsx`
- Server component (RSC page)
- Auth gate: `requireAuth` + `getStoreAccessContextData` — owner only (`accessContext.isOwner`); non-owners and disconnected stores get `notFound()`
- Connection gate: fetch `getStoreMpConnectionData(storeId)` — if status !== 'CONNECTED', redirect to settings/payments with a query param `mp_not_connected=1`
- Renders two Suspense sections (independent fetches):
  - `<MpAccountBalanceFetcher storeId={storeId} />` — above the fold, shows balance card with skeleton fallback
  - `<MpRecentPaymentsFetcher storeId={storeId} />` — below, shows payments table with skeleton fallback
- Page title from i18n: `store.marketplace.accountDashboard.title`

**New fetcher components**
- `features/marketplace/components/mp-account-balance-fetcher.tsx` — RSC; calls `getMpAccountSummaryService` for balance only (or accepts pre-fetched data); renders `MpAccountBalanceCard`
- `features/marketplace/components/mp-recent-payments-fetcher.tsx` — RSC; calls `getMpAccountSummaryService` for payments only; renders `MpRecentPaymentsTable`
- Both are async server components, no `"use client"` — they fetch server-side

**New display components**
- `features/marketplace/components/mp-account-balance-card.tsx`
  - Props: `balance: MpAccountBalance`
  - Uses `BaseCard` / `BaseCardHeader` / `BaseCardContent` pattern
  - Shows three rows: available balance, pending balance, total — all formatted with `Intl.NumberFormat` for ARS currency
  - Last updated timestamp (from when the page rendered) shown in muted text
- `features/marketplace/components/mp-recent-payments-table.tsx`
  - Props: `payments: MpPaymentSummary[]`
  - Renders a table with columns: Date, Amount, Status, Payment type, Payer
  - Status shown as a `Badge` variant: `default` (approved), `secondary` (pending/in_process), `destructive` (rejected/cancelled)
  - Empty state message when no payments
  - No pagination in v1 (limit 20 is the cap)
- Both export from `features/marketplace/components/index.ts`

**Update MercadoPagoConnectCard — "Ver cuenta" button**
- In `features/marketplace/components/mercadopago-connect-card.tsx`, when `status.status === 'CONNECTED'`, add a new button alongside the existing Refresh and Disconnect buttons:
  - Label from i18n: `store.settings.payments.mercadopagoConnect.viewAccountButton`
  - Uses `Link` from `next/link` styled as a `Button` variant `outline` size `sm`
  - href: `/${locale}/stores/${subdomain}/settings/payments/mp-account`
  - Receives `subdomain` and `locale` as props (add to `MercadoPagoConnectCardProps`)
- `locale` comes from `useParams()` or passed from the server component that renders the card

**Internationalization**
- Add keys to `messages/es.json` and `messages/en.json`:
  - Under `store.marketplace.accountDashboard`:
    - `title` — page title ("Dashboard de cuenta MP" / "MP Account Dashboard")
    - `balanceCard.title`, `balanceCard.available`, `balanceCard.pending`, `balanceCard.total`, `balanceCard.lastUpdated`, `balanceCard.currency`
    - `paymentsTable.title`, `paymentsTable.columns.date`, `paymentsTable.columns.amount`, `paymentsTable.columns.status`, `paymentsTable.columns.type`, `paymentsTable.columns.payer`, `paymentsTable.empty`
    - `paymentsTable.status.approved`, `paymentsTable.status.pending`, `paymentsTable.status.rejected`, `paymentsTable.status.cancelled`, `paymentsTable.status.other`
    - `paymentsTable.paymentType.credit_card`, `paymentsTable.paymentType.debit_card`, `paymentsTable.paymentType.account_money`, `paymentsTable.paymentType.ticket`, `paymentsTable.paymentType.bank_transfer`, `paymentsTable.paymentType.other`
    - `error.noConnection` — shown when redirected with `mp_not_connected=1`
  - Under `store.settings.payments.mercadopagoConnect`:
    - `viewAccountButton` — "Ver cuenta" / "View account"

## Visual Design

No visual assets provided. Follow existing patterns:

- **Page layout**: `ContainerInner` wrapper, `flex flex-col gap-6`, consistent with `OperationsExpiryPage` and similar RSC pages
- **Balance card**: `BaseCard` with `BaseCardHeader` (title + currency badge) and `BaseCardContent` with three `flex justify-between` rows (label + formatted value). Values in `font-semibold`. Available balance is the primary figure (slightly larger text).
- **Payments table**: `BaseCard` wrapping a standard HTML table with `text-sm` rows; no `@tanstack/react-table` in v1 (overkill for 20 rows). Status badges follow `BADGE_VARIANT_BY_STATUS` pattern from `MercadoPagoConnectCard`.
- **Skeleton fallbacks**: match the `*-skeleton.tsx` pattern in `features/stores/components/settings/payments/` — use `Skeleton` from `features/shadcn/components/ui/skeleton`.

## Existing Code to Leverage

- `features/marketplace/utils/token-encryption.ts` — `decryptToken(encrypted: string): string` for decrypting the stored access token
- `features/marketplace/utils/get-mercadopago-config-for-token.ts` — `getMercadoPagoConfigForToken(accessToken)` for building the MP SDK config
- `features/marketplace/data/get-store-mp-connection.data.ts` — `getStoreMpConnectionData(storeId)` for fetching the stored connection
- `features/global/components/base-card` — `BaseCard`, `BaseCardHeader`, `BaseCardContent` for card layout
- `features/shadcn/components/ui/badge` — `Badge` for status indicators
- `features/shadcn/components/ui/skeleton` — `Skeleton` for loading states
- `features/marketplace/constants/messages.ts` — existing error/success message constants; extend rather than create new file
- `Payment` client from `mercadopago` SDK — already used in other marketplace services; instantiate with `getMercadoPagoConfigForToken`

## Out of Scope

- Account movements / withdrawal history (v2 — requires `/v1/account/movements` which needs further API verification)
- Pagination of payments (v2)
- Filtering or date range selection for payments (v2)
- Employees with `can_view_reports` accessing this page (owner-only in v1)
- Real-time or polling updates (page refresh is the mechanism in v1)
- CSV export of payments (v2)
- Dispute / chargeback detail (v2)
