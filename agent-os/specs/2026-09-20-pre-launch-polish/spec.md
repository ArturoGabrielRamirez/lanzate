# Specification: Pre-Launch Polish Sprint

## Goal

Standardize all user-facing numeric formatting to the Rioplatense convention, correct all tuteo forms to voseo across `messages/es.json`, hardcoded component strings, and core transactional email templates, and produce a one-time report of JSX string literals not yet in i18n.

## User Stories

- As a store owner, I want to see prices and quantities formatted consistently (`$ 110.120,00`) so that the app reads as professional and trustworthy.
- As an Argentine user, I want all copy to address me in voseo so that the product feels native to my culture and dialect.

## Specific Requirements

**Track 1 — Centralize numeric formatting: currency**
- `features/global/utils/format-currency.ts` already exists and outputs `$ 110.120,00` using `Intl.NumberFormat` with `es-AR` locale and `ARS` currency; keep this implementation, do not rewrite it
- Delete the three duplicate local formatters: `formatCurrencyARS` in `billing/utils/invoice-pdf-template.ts`, the inline `Intl.NumberFormat` in `billing/components/billing-history-table.tsx`, and the local `toLocaleString` currency formatter in `product-expiry/components/report-batch-dialog.tsx`; replace each call site with `formatCurrency` from `@/features/global/utils`
- Migrate all remaining display-layer `toFixed(2)` calls that render a price to the user — found in `products/components/` (variant-card-row, product-card, product-card-row, product-card-default, product-variant-section), `sales/components/checkout-form/steps/checkout-single-step.tsx` (order total display lines), and `sales/components/checkout-success-overlay.tsx`
- **EXPLICIT NON-NEGOTIABLE RULE**: Any `toFixed(2)` call that produces a string stored in form state, fed to an API payload, or used in a calculation (e.g., `payment-item.tsx`, `checkout-payment-step.tsx`, `checkout-single-step.tsx` payment row updates) must NOT be touched — only calls that render a value directly to JSX are in scope
- `formatCurrency` and `formatNumber` are display-only utilities — they must never be used to produce values that flow into business logic

**Track 1 — Centralize numeric formatting: quantities and percentages**
- Add `formatNumber` as a sibling pure function in `features/global/utils/format-currency.ts` (or a new `format-number.ts` in the same directory); it formats integers and decimals using `es-AR` locale with no currency style
- Export `formatNumber` from `features/global/utils/index.ts` alongside `formatCurrency`
- Migrate display-layer quantity calls: `toLocaleString('es-AR')` in `product-expiry/components/` (batch-table, renewal-approval-dialog, resolve-batch-hold-dialog, report-batch-dialog) and `sale-events/components/sale-event-form.tsx`; use `formatNumber` for integer stock/quantity values
- Migrate `analytics/components/analytics-kpi-cards.tsx` — `completedOrders.toLocaleString()` call should use `formatNumber`; `toFixed(1)%` percentage label should use `formatNumber` with 1 decimal fraction option
- Percentage-style `toFixed(1)` renders (e.g., `pct.toFixed(1)%` in `product-pricing-change-badge.tsx`, `product-reviews.tsx` rating) are in scope for `formatNumber`; keep the `%` or label concatenation as-is in JSX

**Track 2 — Rioplatense voseo audit: `messages/es.json`**
- Do a full pass of `messages/es.json` scanning for all of these tuteo patterns: imperative forms without tilde (`haz`, `ingresa`, `despega`, `toma`, `revisa`, and all similar forms), subject pronoun `tú`, non-imperative second-person conjugations (`tienes`, `puedes`, `quieres`, `debes`, `eres`, and all similar present-tense tuteo forms)
- Replace with voseo equivalents: imperative → add tilde (`hacé`, `ingresá`, `despegá`, `tomá`, `revisá`); subject pronoun → `vos`; non-imperative conjugations → `tenés`, `podés`, `querés`, `debés`, `sos`, etc.
- Possessive `tu` (as in "tu tienda", "tu cuenta") must NOT be changed — it is already correct in Rioplatense and is grammatically distinct from subject pronoun `tú`
- After edits to `es.json` run `bun run scripts/i18n-check.ts` to verify key parity between `es.json` and `en.json` is maintained

**Track 2 — Rioplatense voseo audit: hardcoded component strings**
- Grep all `features/` JSX/TSX files for the same tuteo patterns listed above and fix in-place; known findings: "No tienes notificaciones pendientes." in `notification-bell.tsx` and placeholder "Cómo quieres que te vean" in `edit-profile-dialog.tsx`
- Hardcoded strings corrected here do NOT need to be migrated to i18n as part of this track (that is Track 3 scope); just fix the voseo form in place

**Track 2 — Rioplatense voseo audit: core transactional email templates**
- Locate the Supabase email templates for: welcome/signup confirmation, password recovery, and purchase/order confirmation — these may be stored in the Supabase dashboard or as local files
- Apply the same tuteo → voseo correction pass as above to each of the three templates
- Lower-traffic templates beyond these three are explicitly deferred post-launch

**Track 3 — Hardcoded string detection script**
- Create `scripts/detect-hardcoded-strings.ts` as a one-time Bun/Node script; the existing `scripts/i18n-check.ts` handles key parity only — this is a separate script for JSX literal detection
- The script scans all `.tsx` and `.jsx` files under `features/` and `app/`, extracts string literals that appear to be user-visible UI text (heuristic: length > 3, contains a space or letter, not a className value, testid, URL, or import path), and outputs a report to the console or to a file like `scripts/hardcoded-strings-report.txt`
- Report format: one finding per line with file path, line number, and the detected string
- The script does not modify any source files; it is read-only
- Wiring into CI or pre-commit hooks is explicitly out of scope for this sprint

**Track 3 — Hardcoded string migration (time-permitting)**
- Using the report generated above, migrate discovered strings to appropriate keys in `messages/es.json` and replace in-component with `useTranslations` calls — only if time permits after Tracks 1 and 2 are complete
- Follow the existing nested key structure of `es.json` when adding new keys
- After any migration, run `scripts/i18n-check.ts` to confirm key parity

## Visual Design

No visual assets provided.

## Existing Code to Leverage

**`features/global/utils/format-currency.ts` — existing `formatCurrency` function**
- Already uses `Intl.NumberFormat` with `es-AR` locale and `ARS` currency, outputs the correct `$ 110.120,00` convention
- Already exported from `features/global/utils/index.ts` — no new export plumbing needed for `formatCurrency`
- Add `formatNumber` as a peer export in the same file or a new `format-number.ts` in the same directory, following the same pure-function pattern

**`scripts/i18n-check.ts` — existing i18n key-parity script**
- Scans `messages/es.json` and `messages/en.json` and reports missing keys and mojibake
- Use it as a reference for the script structure and how to read JSON files in the scripts directory
- Run it after every edit to `es.json` to ensure key parity is not broken

**`features/billing/utils/invoice-pdf-template.ts` — local `formatCurrencyARS` duplicate**
- Contains a local `Intl.NumberFormat` wrapper that replicates what `formatCurrency` does; it should be deleted and its call sites replaced with the global utility

**`features/product-expiry/components/report-batch-dialog.tsx` — local formatter duplicate**
- Contains an inline `toLocaleString` currency formatter; delete it and replace with `formatCurrency` for currency values and `formatNumber` for quantity values

**`features/billing/components/billing-history-table.tsx` — local formatter duplicate**
- Contains an inline `Intl.NumberFormat` call for currency display; delete and replace with `formatCurrency`

## Out of Scope

- Modifying any `toFixed(2)` call that produces a string value stored in form state, sent to an API, or used in arithmetic — these must not be changed under any circumstances
- Changing possessive `tu` ("tu tienda", "tu cuenta", "tu perfil") — correct in Rioplatense, must not be modified
- Voseo audit or corrections to email templates beyond the three core transactional ones (welcome, password recovery, order confirmation)
- Wiring the hardcoded-string detection script into CI or pre-commit hooks
- Migrating every hardcoded string found by the detection script — the report is the primary deliverable; full migration is time-permitting only
- Any new features, UI redesigns, or database/API changes
- Changing the Argentine Peso currency code or locale defaults in `formatCurrency`
- Internationalization of email template content beyond voseo corrections (e.g., multi-locale email support)
