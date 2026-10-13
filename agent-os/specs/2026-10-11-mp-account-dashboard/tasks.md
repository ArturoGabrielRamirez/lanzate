# Task Breakdown: MercadoPago Account Dashboard

## Overview

Total Task Groups: 5
Key dependency chain: Types → API utilities + Service → Action → Page + Components → Connect card update

---

## Task List

### Foundation Layer

#### Task Group 1: Types & API Utility
**Dependencies:** None

- [ ] 1.0 Define types and create the balance fetch utility
  - [ ] 1.1 Write 2 focused tests for the balance utility
    - Test: `getMpAccountBalance` returns a valid `MpAccountBalance` when the MP API responds with 200
    - Test: `getMpAccountBalance` throws when the MP API responds with a non-ok status
    - Place in `__tests__/features/marketplace/utils/get-mp-account-balance.test.ts`
    - Use `fetch` mock (global mock with `vi.stubGlobal` or equivalent in Bun test)
  - [ ] 1.2 Add types to `features/marketplace/types/marketplace.types.ts`
    - Add `MpAccountBalance` interface: `{ available_balance: number; unavailable_balance: number; total_amount: number; currency_id: string }`
    - Add `MpPaymentSummary` interface: `{ id: number; date_created: string; date_approved: string | null; status: string; status_detail: string; transaction_amount: number; currency_id: string; payment_type_id: string; payer: { first_name: string | null; last_name: string | null; email: string } | null }`
    - Add `MpAccountSummary` interface: `{ balance: MpAccountBalance; payments: MpPaymentSummary[] }`
  - [ ] 1.3 Create `features/marketplace/utils/get-mp-account-balance.ts`
    - Exports `getMpAccountBalance(accessToken: string): Promise<MpAccountBalance>`
    - Calls `fetch('https://api.mercadopago.com/v1/account/balance', { headers: { Authorization: \`Bearer ${accessToken}\` } })`
    - If `!response.ok`, throws `new Error(\`MP balance API error: ${response.status}\`)`
    - Parses and returns `res.json()` cast to `MpAccountBalance`
  - [ ] 1.4 Add `getMpAccountBalance` to `features/marketplace/utils/index.ts`
  - [ ] 1.5 Ensure utility tests pass
    - Run only the 2 tests written in 1.1

**Acceptance Criteria:**
- `MpAccountBalance`, `MpPaymentSummary`, `MpAccountSummary` types exist in `marketplace.types.ts`
- `getMpAccountBalance` fetches from the correct MP endpoint with Bearer auth
- Throws on non-ok response; returns typed object on success
- The 2 tests from 1.1 pass

---

### Backend Layer

#### Task Group 2: Service & Action
**Dependencies:** Task Group 1

- [ ] 2.0 Create the account summary service and server action
  - [ ] 2.1 Write 3 focused tests for the service
    - Test: `getMpAccountSummaryService` throws `'NO_CONNECTION'` when no MP connection exists for the store
    - Test: `getMpAccountSummaryService` throws `'NO_CONNECTION'` when connection status is not `'CONNECTED'`
    - Test: `getMpAccountSummaryService` calls balance fetch and payment search in parallel and returns combined `MpAccountSummary`
    - Place in `__tests__/features/marketplace/services/get-mp-account-summary.test.ts`
    - Mock `getStoreMpConnectionData`, `decryptToken`, `getMpAccountBalance`, and the MP `Payment` client
  - [ ] 2.2 Create `features/marketplace/services/get-mp-account-summary.service.ts`
    - Import `getStoreMpConnectionData` from `@/features/marketplace/data/get-store-mp-connection.data`
    - Import `decryptToken` from `@/features/marketplace/utils/token-encryption`
    - Import `getMercadoPagoConfigForToken` from `@/features/marketplace/utils/get-mercadopago-config-for-token`
    - Import `getMpAccountBalance` from `@/features/marketplace/utils/get-mp-account-balance`
    - Import `Payment` from `mercadopago`
    - Check connection exists and status === 'CONNECTED'; throw `new Error('NO_CONNECTION')` otherwise
    - Decrypt token: `const accessToken = decryptToken(connection.accessTokenEncrypted!)`
    - Build seller config: `const sellerConfig = getMercadoPagoConfigForToken(accessToken)`
    - Run in parallel:
      ```ts
      const [balance, paymentSearchResult] = await Promise.all([
        getMpAccountBalance(accessToken),
        new Payment(sellerConfig).search({ options: { sort: 'date_created', criteria: 'desc', limit: 20 } }),
      ])
      ```
    - Map `paymentSearchResult.results` to `MpPaymentSummary[]` picking only the fields defined in the type
    - Return `{ balance, payments }`
    - Add to `features/marketplace/services/index.ts`
  - [ ] 2.3 Create `features/marketplace/actions/get-mp-account-summary.action.ts`
    - Mark `'use server'`
    - Auth-gated via `requireAuth`
    - Owner-only via `getOwnedStoreByIdData(storeId, dbUser.id)` — throw `MARKETPLACE_ERROR_MESSAGES.NOT_OWNER` if not owner
    - Wrap in `actionWrapper`: call `getMpAccountSummaryService(storeId)` and return `formatSuccess(..., result)`
    - Add to `features/marketplace/actions/index.ts`
  - [ ] 2.4 Ensure service tests pass
    - Run only the 3 tests written in 2.1

**Acceptance Criteria:**
- `getMpAccountSummaryService` throws `'NO_CONNECTION'` for missing or non-CONNECTED stores
- Service calls balance and payment search in parallel with the decrypted seller token
- Action is auth + owner gated; returns `ServerResponse<MpAccountSummary>`
- The 3 tests from 2.1 pass

---

### Frontend — Components

#### Task Group 3: Display Components
**Dependencies:** Task Group 1 (types)

- [ ] 3.0 Build balance card and payments table components
  - [ ] 3.1 Write 3 focused tests for display components
    - Test: `MpAccountBalanceCard` renders the available, pending, and total balance values formatted as currency
    - Test: `MpRecentPaymentsTable` renders one row per payment and shows an empty state message when `payments` is empty
    - Test: `MpRecentPaymentsTable` renders correct `Badge` variant for each status: `approved` → `default`, `pending` → `secondary`, `rejected` → `destructive`
    - Place in `__tests__/features/marketplace/components/mp-account-dashboard.test.tsx`
  - [ ] 3.2 Add i18n keys to `messages/es.json` and `messages/en.json`
    - Under `store.marketplace.accountDashboard`:
      - `title`: "Dashboard de cuenta MP" / "MP Account Dashboard"
      - `balanceCard.title`: "Balance de cuenta" / "Account Balance"
      - `balanceCard.available`: "Disponible" / "Available"
      - `balanceCard.pending`: "En proceso" / "Pending"
      - `balanceCard.total`: "Total" / "Total"
      - `balanceCard.lastUpdated`: "Actualizado {time}" / "Updated {time}"
      - `paymentsTable.title`: "Últimos cobros" / "Recent Payments"
      - `paymentsTable.empty`: "No hay cobros recientes" / "No recent payments"
      - `paymentsTable.columns.date`: "Fecha" / "Date"
      - `paymentsTable.columns.amount`: "Monto" / "Amount"
      - `paymentsTable.columns.status`: "Estado" / "Status"
      - `paymentsTable.columns.type`: "Método" / "Method"
      - `paymentsTable.columns.payer`: "Pagador" / "Payer"
      - `paymentsTable.status.approved`: "Aprobado" / "Approved"
      - `paymentsTable.status.pending`: "Pendiente" / "Pending"
      - `paymentsTable.status.in_process`: "En proceso" / "In process"
      - `paymentsTable.status.rejected`: "Rechazado" / "Rejected"
      - `paymentsTable.status.cancelled`: "Cancelado" / "Cancelled"
      - `paymentsTable.status.other`: "Otro" / "Other"
      - `paymentsTable.paymentType.credit_card`: "Tarjeta de crédito" / "Credit card"
      - `paymentsTable.paymentType.debit_card`: "Tarjeta de débito" / "Debit card"
      - `paymentsTable.paymentType.account_money`: "Dinero en cuenta" / "Account money"
      - `paymentsTable.paymentType.ticket`: "Efectivo" / "Cash"
      - `paymentsTable.paymentType.bank_transfer`: "Transferencia" / "Bank transfer"
      - `paymentsTable.paymentType.other`: "Otro" / "Other"
    - Under `store.settings.payments.mercadopagoConnect`:
      - `viewAccountButton`: "Ver cuenta" / "View account"
  - [ ] 3.3 Create `features/marketplace/components/mp-account-balance-card.tsx`
    - Server component (no `"use client"`)
    - Props: `balance: MpAccountBalance`
    - Use `BaseCard`, `BaseCardHeader` (title from i18n + currency badge), `BaseCardContent`
    - Three `flex justify-between gap-2` rows: available, pending, total
    - Format all amounts with `new Intl.NumberFormat('es-AR', { style: 'currency', currency: balance.currency_id }).format(amount)`
    - Available balance row: slightly larger text (`text-base font-semibold`) vs others (`text-sm font-medium`)
    - Last updated line at the bottom: `text-xs text-muted-foreground` showing the current server time (pass `lastUpdated: Date` as prop from the fetcher)
    - Export from `features/marketplace/components/index.ts`
  - [ ] 3.4 Create `features/marketplace/components/mp-recent-payments-table.tsx`
    - Server component
    - Props: `payments: MpPaymentSummary[]`
    - Wraps in `BaseCard` with `BaseCardHeader` title from i18n
    - Empty state: centered `text-sm text-muted-foreground` paragraph with translated `paymentsTable.empty` when `payments.length === 0`
    - Table: `w-full text-sm` with columns: Date, Amount, Status, Method, Payer
    - Date column: `new Date(payment.date_created).toLocaleDateString('es-AR')` (or locale-aware)
    - Amount: formatted with `Intl.NumberFormat` using `payment.currency_id`
    - Status: `Badge` — use a `PAYMENT_STATUS_BADGE_VARIANT` map: `approved` → `default`, `pending`/`in_process` → `secondary`, `rejected`/`cancelled` → `destructive`, otherwise `outline`
    - Method: map `payment_type_id` to i18n key `paymentsTable.paymentType.*`; fall back to `paymentType.other`
    - Payer: `payment.payer?.email ?? '—'` (truncated to `max-w-[140px] truncate`)
    - Export from `features/marketplace/components/index.ts`
  - [ ] 3.5 Create skeleton components
    - `features/marketplace/components/mp-account-balance-skeleton.tsx` — `BaseCard` shape with 3 `Skeleton` lines inside
    - `features/marketplace/components/mp-recent-payments-skeleton.tsx` — `BaseCard` shape with 5 `Skeleton` rows (simulating table rows)
    - Both export from `features/marketplace/components/index.ts`
  - [ ] 3.6 Ensure component tests pass
    - Run only the 3 tests from 3.1

**Acceptance Criteria:**
- `MpAccountBalanceCard` renders three balance rows with ARS-formatted values and a timestamp
- `MpRecentPaymentsTable` renders rows for each payment and shows empty state when list is empty
- Status badge variants map correctly per status string
- All user-facing strings come from locale files
- The 3 tests from 3.1 pass

---

### Frontend — Page & Fetchers

#### Task Group 4: Page, Fetchers & Connect Card Update
**Dependencies:** Task Groups 2 and 3

- [ ] 4.0 Build the page, RSC fetchers, and update the connect card
  - [ ] 4.1 Create `features/marketplace/components/mp-account-balance-fetcher.tsx`
    - Async server component
    - Props: `storeId: string`
    - Calls `getMpAccountSummaryService(storeId)` (import directly — not via the action, since this is server-side)
    - Passes `result.balance` to `MpAccountBalanceCard` with `lastUpdated={new Date()}`
    - On service throw: if error message is `'NO_CONNECTION'`, render a simple `<p>` with disconnected state; otherwise rethrow
    - Export from `features/marketplace/components/index.ts`
  - [ ] 4.2 Create `features/marketplace/components/mp-recent-payments-fetcher.tsx`
    - Async server component; same pattern as 4.1
    - Passes `result.payments` to `MpRecentPaymentsTable`
    - Export from `features/marketplace/components/index.ts`
  - [ ] 4.3 Create `app/[locale]/(private)/stores/[subdomain]/settings/payments/mp-account/page.tsx`
    - Async server component
    - Import `requireAuth`, `getStoreAccessContextData`, `getStoreMpConnectionData`
    - Auth: call `requireAuth()` + `getStoreAccessContextData(subdomain, dbUser.id)`
    - If no context or `deletedAt`: `notFound()`
    - Permission: `if (!accessContext.isOwner) notFound()` (owner-only)
    - Connection check: `const connection = await getStoreMpConnectionData(accessContext.store.id)`; if `!connection || connection.status !== 'CONNECTED'`, redirect to `/${locale}/stores/${subdomain}/settings/payments?mp_not_connected=1`
    - Page layout:
      ```tsx
      <ContainerInner className="grow flex flex-col gap-6">
        <h1>{t('title')}</h1>
        <Suspense fallback={<MpAccountBalanceSkeleton />}>
          <MpAccountBalanceFetcher storeId={storeId} />
        </Suspense>
        <Suspense fallback={<MpRecentPaymentsSkeleton />}>
          <MpRecentPaymentsFetcher storeId={storeId} />
        </Suspense>
      </ContainerInner>
      ```
    - Add `generateMetadata` returning `{ title: t('title') }`
  - [ ] 4.4 Update `features/marketplace/types/components.ts`
    - Add `subdomain: string` and `locale: string` to `MercadoPagoConnectCardProps`
  - [ ] 4.5 Update `features/marketplace/components/mercadopago-connect-card.tsx`
    - Accept `subdomain` and `locale` from props
    - In the CONNECTED branch button group, add a new button before Refresh:
      ```tsx
      <Button variant="outline" size="sm" asChild>
        <Link href={`/${locale}/stores/${subdomain}/settings/payments/mp-account`}>
          <ExternalLink className="size-4" />
          {t('viewAccountButton')}
        </Link>
      </Button>
      ```
    - Import `Link` from `next/link` and `ExternalLink` from `lucide-react`
  - [ ] 4.6 Update the component that renders `MercadoPagoConnectCard` to pass `subdomain` and `locale`
    - Find where `MercadoPagoConnectCard` is instantiated (likely in `features/stores/components/settings/payments/payment-settings-card.tsx` or similar)
    - Pass `subdomain` (already available as a prop) and `locale` (from `useParams()` or server-side `params`)

**Acceptance Criteria:**
- Page at `/stores/[subdomain]/settings/payments/mp-account` renders for CONNECTED owners
- Non-owners and non-CONNECTED stores cannot reach the page (notFound / redirect)
- Balance card and payments table render with real data; skeletons show during load
- "Ver cuenta" button appears on the connect card only when status is CONNECTED
- Button links to the correct page URL

---

### Testing

#### Task Group 5: Test Review & Gap Analysis
**Dependencies:** Task Groups 1–4

- [ ] 5.0 Review tests and fill critical gaps only
  - [ ] 5.1 Review tests from Task Groups 1–3 (8 tests total)
    - 2 utility tests (Group 1)
    - 3 service tests (Group 2)
    - 3 component tests (Group 3)
  - [ ] 5.2 Identify critical coverage gaps
    - Focus on: service throws correctly for disconnected stores, balance formatter edge cases (zero balance, large amounts), status badge variant coverage
    - Do NOT assess broader application coverage
  - [ ] 5.3 Write up to 5 additional tests to fill gaps
    - Maximum 5 new tests; skip edge cases that are already implicitly covered
  - [ ] 5.4 Run all feature tests
    - `bun test __tests__/features/marketplace/`
    - Expected total: approximately 8–13 tests
    - Do NOT run the full test suite

**Acceptance Criteria:**
- All feature-specific tests pass
- Service error paths are covered (no connection, disconnected status)
- No more than 5 additional tests added

---

## Execution Order

1. **Task Group 1** — Types + balance utility (no dependencies; unblocks everything)
2. **Task Group 2** — Service + action (depends on Group 1 types)
3. **Task Group 3** — Display components (can start in parallel with Group 2; needs only types from Group 1)
4. **Task Group 4** — Page, fetchers, connect card update (depends on Groups 2 and 3)
5. **Task Group 5** — Test review (depends on all previous groups)

**Parallelization note:** Task Groups 2 and 3 can be worked simultaneously after Group 1 completes.
