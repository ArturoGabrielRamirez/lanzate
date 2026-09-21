# Task Breakdown: Pre-Launch Polish Sprint

## Overview
Total Task Groups: 6
Total Tasks: 6 top-level tasks (plus sub-tasks)

Three parallel tracks with a shared dependency on Group 1:
- **Track 1** (Groups 1–3): Numeric formatting centralization
- **Track 2** (Group 4): Rioplatense voseo audit and corrections
- **Track 3** (Group 5): Hardcoded string detection script
- **Group 6**: Test review and gap analysis across all tracks

---

## Task List

### Track 1 — Numeric Formatting

#### Task Group 1: Add formatNumber Utility
**Dependencies:** None

- [x] 1.0 Complete the formatNumber utility
  - [x] 1.1 Write 2–4 focused unit tests for `formatNumber`
    - Test integer formatting (`1234` → `"1.234"` with `es-AR` locale, no decimals)
    - Test decimal formatting (`1234.5` → `"1.234,5"` with 1 fraction digit option)
    - Test percentage display option (`0.847` with 1 decimal → `"0,8"`) — result is the number portion only; the `%` symbol stays in JSX
    - Place tests in `__tests__/features/global/utils/format-number.test.ts`
  - [x] 1.2 Add `formatNumber` as a pure function alongside `formatCurrency` in `features/global/utils/format-currency.ts`
    - Signature: `formatNumber(value: number, options?: Intl.NumberFormatOptions, locale?: string): string`
    - Default locale: `'es-AR'`; no currency style
    - Accept an optional `fractionDigits` shorthand or pass through raw `Intl.NumberFormatOptions` — whichever matches the call sites found in Groups 2 and 3
    - Follow the same pure-function pattern as the existing `formatCurrency` — no classes, no side effects
    - Add JSDoc comment following the same format as `formatCurrency`
  - [x] 1.3 Export `formatNumber` from `features/global/utils/index.ts`
    - Add alongside the existing `formatCurrency` named export
    - Use `@/` alias in all import sites, not relative paths
  - [x] 1.4 Ensure Group 1 unit tests pass
    - Run ONLY the 2–4 tests written in 1.1: `bun test __tests__/features/global/utils/format-number.test.ts`
    - Do NOT run the full test suite at this stage

**Acceptance Criteria:**
- `formatNumber` exists as a named export from `@/features/global/utils`
- The 2–4 tests written in 1.1 all pass
- Function is a pure function (no class, no side effects)
- Locale defaults to `'es-AR'` with no currency style

---

#### Task Group 2: Currency Display Migration — Delete Duplicates and Migrate toFixed(2) Display Calls
**Dependencies:** Task Group 1

**CRITICAL RULE (non-negotiable):** Any `toFixed(2)` that produces a string stored in form state, fed to an API payload, or used in arithmetic (`payment-item.tsx`, `checkout-payment-step.tsx`, payment row update logic in `checkout-single-step.tsx`) must NOT be touched. Only calls that render a value directly into JSX are in scope. Verify the context of each call site before migrating.

- [x] 2.0 Complete currency display migration
  - [x] 2.1 Write 2–4 focused tests for currency display rendering
    - Test that a known product price renders with the Rioplatense format (`$ 1.500,00`) in a critical display component — use a lightweight render test or snapshot
    - Test that the billing history table renders an ARS amount correctly after migration
    - Place tests in `__tests__/features/global/utils/format-currency-migration.test.ts` or alongside the relevant component tests
  - [x] 2.2 Delete the duplicate `formatCurrencyARS` function in `features/billing/utils/invoice-pdf-template.ts`
    - Import `formatCurrency` from `@/features/global/utils` instead
    - Replace every call site of `formatCurrencyARS` in that file with `formatCurrency`
    - Remove the now-unused local function definition and any local `Intl.NumberFormat` import it brought in
  - [x] 2.3 Delete the inline `Intl.NumberFormat` currency call in `features/billing/components/billing-history-table.tsx`
    - Import `formatCurrency` from `@/features/global/utils`
    - Replace the inline formatter with the utility call
  - [x] 2.4 Delete the inline `toLocaleString` currency formatter in `features/product-expiry/components/report-batch-dialog.tsx`
    - Import `formatCurrency` from `@/features/global/utils`
    - Replace currency-display call sites with `formatCurrency`
    - Note: quantity display calls in the same file are handled in Group 3
  - [x] 2.5 Migrate display-layer `toFixed(2)` price renders in `features/products/components/`
    - Files in scope: `variant-card-row`, `product-card`, `product-card-row`, `product-card-default`, `product-variant-section`
    - For each file: locate every `toFixed(2)` that renders directly into JSX (i.e., the result is passed directly to a JSX text node or prop); replace with `formatCurrency(value)`
    - Before touching any `toFixed(2)`, confirm its output is NOT assigned to a variable used outside the JSX expression; if it feeds state or a calculation, leave it untouched
  - [x] 2.6 Migrate display-layer `toFixed(2)` order total display lines in `features/sales/components/checkout-form/steps/checkout-single-step.tsx`
    - Only the lines that render the order total to the user are in scope
    - Payment row update logic that writes back to form state or recalculates totals must not be changed
    - Confirm the context of each `toFixed(2)` call before migrating
  - [x] 2.7 Migrate display-layer `toFixed(2)` in `features/sales/components/checkout-success-overlay.tsx`
    - Replace the display render call with `formatCurrency`
  - [x] 2.8 Ensure Group 2 tests pass
    - Run ONLY the 2–4 tests written in 2.1
    - Also run a TypeScript typecheck to catch any type errors introduced by the migration: `bun typecheck` (or the project's equivalent)
    - Do NOT run the full test suite at this stage

**Acceptance Criteria:**
- The three duplicate local formatters are deleted; no references remain
- All in-scope display-layer `toFixed(2)` price renders use `formatCurrency`
- No `toFixed(2)` calls in form state, API payload, or calculation logic have been modified
- The 2–4 tests written in 2.1 pass
- TypeScript reports no new type errors

---

#### Task Group 3: Quantity and Percentage Display Migration
**Dependencies:** Task Group 1

- [x] 3.0 Complete quantity and percentage display migration
  - [x] 3.1 Write 2–4 focused tests for quantity and percentage display
    - Test that a stock count (`1234`) renders as `"1.234"` (es-AR thousands separator) via `formatNumber` in a known component
    - Test that a percentage value (`84.7`) renders as `"84,7"` (with 1 decimal, es-AR comma) via `formatNumber`
    - Place tests in `__tests__/features/global/utils/format-number-migration.test.ts`
  - [x] 3.2 Migrate `toLocaleString('es-AR')` quantity calls in `features/product-expiry/components/`
    - Files in scope: `batch-table`, `renewal-approval-dialog`, `resolve-batch-hold-dialog`, `report-batch-dialog`
    - Replace `value.toLocaleString('es-AR')` with `formatNumber(value)` for integer stock/quantity values
    - Import `formatNumber` from `@/features/global/utils`
  - [x] 3.3 Migrate `toLocaleString('es-AR')` quantity call in `features/sale-events/components/sale-event-form.tsx`
    - Replace with `formatNumber(value)`
  - [x] 3.4 Migrate `features/analytics/components/analytics-kpi-cards.tsx`
    - Replace `completedOrders.toLocaleString()` with `formatNumber(completedOrders)`
    - Replace the `toFixed(1)%` percentage label with `formatNumber(value, { maximumFractionDigits: 1, minimumFractionDigits: 1 })` — keep the `%` suffix in JSX as-is
  - [x] 3.5 Migrate percentage-style `toFixed(1)` renders elsewhere
    - `features/products/components/product-pricing-change-badge.tsx`: replace `pct.toFixed(1)%` render with `formatNumber(pct, { maximumFractionDigits: 1, minimumFractionDigits: 1 })` + `%` suffix in JSX
    - `features/products/components/product-reviews.tsx`: replace the rating `toFixed(1)` display render with `formatNumber`
  - [x] 3.6 Ensure Group 3 tests pass
    - Run ONLY the 2–4 tests written in 3.1
    - Also run TypeScript typecheck to catch type errors
    - Do NOT run the full test suite at this stage

**Acceptance Criteria:**
- All `toLocaleString('es-AR')` quantity display calls replaced with `formatNumber`
- Percentage display `toFixed(1)` renders replaced with `formatNumber` where the result is rendered directly to JSX
- The 2–4 tests written in 3.1 pass
- TypeScript reports no new type errors

---

### Track 2 — Rioplatense Voseo Audit

#### Task Group 4: Voseo Copy Audit and Corrections
**Dependencies:** None (can run in parallel with Groups 1–3)

- [x] 4.0 Complete voseo copy audit
  - [x] 4.1 Audit and fix `messages/es.json` — full tuteo pass
    - Grep `messages/es.json` for all of the following tuteo patterns (review each match in context before changing):
      - Imperative forms without tilde: `haz`, `ingresa`, `despega`, `toma`, `revisa`, and any similar second-person imperatives
      - Subject pronoun: `tú` (with accent — distinct from possessive `tu`)
      - Non-imperative second-person conjugations: `tienes`, `puedes`, `quieres`, `debes`, `eres`, and all similar present-tense tuteo forms
    - Replace with voseo equivalents:
      - Imperatives → add tilde: `hacé`, `ingresá`, `despegá`, `tomá`, `revisá`
      - Subject pronoun: `tú` → `vos`
      - Conjugations: `tenés`, `podés`, `querés`, `debés`, `sos`
    - **DO NOT change** possessive `tu` ("tu tienda", "tu cuenta", "tu perfil") — it is correct in Rioplatense and must not be modified
    - Edit the JSON in-place; do not reformat or reorder keys
  - [x] 4.2 Run i18n-check after es.json edits
    - Run `bun run scripts/i18n-check.ts` and confirm it exits with `[i18n:check] OK`
    - If key parity errors appear, fix the missing keys in `en.json` to match any newly added or renamed keys in `es.json`
  - [x] 4.3 Audit and fix hardcoded tuteo strings in `features/` JSX/TSX files
    - Grep all `.tsx` and `.jsx` files under `features/` for the same tuteo patterns listed in 4.1
    - Known findings to fix in-place:
      - "No tienes notificaciones pendientes." in `notification-bell.tsx` → "No tenés notificaciones pendientes."
      - Placeholder "Cómo quieres que te vean" in `edit-profile-dialog.tsx` → "Cómo querés que te vean"
    - Fix any additional findings from the grep in-place in the source file
    - These fixes do NOT need to be migrated to `es.json` as part of this task (that is Track 3 scope)
  - [x] 4.4 Audit and fix core transactional email templates
    - Locate the Supabase email templates for: welcome/signup confirmation, password recovery, and purchase/order confirmation (check Supabase dashboard or any local template files in `supabase/` or `emails/`)
    - Apply the same tuteo → voseo correction pass as in 4.1 to each of the three templates
    - Lower-traffic templates beyond these three are explicitly deferred post-launch
    - Document where the templates were found (dashboard URL or file path) in a comment or note so future sprints can find them
  - [x] 4.5 Verify no tuteo regressions remain
    - Run a final grep over `messages/es.json` and `features/` for the key tuteo patterns from 4.1 to confirm no remaining matches
    - Run `bun run scripts/i18n-check.ts` once more to confirm key parity is still clean

**Acceptance Criteria:**
- `messages/es.json` contains no tuteo imperative forms, no subject pronoun `tú`, no tuteo conjugations
- Possessive `tu` is unchanged throughout the file
- `bun run scripts/i18n-check.ts` exits OK with no key parity errors
- Known hardcoded tuteo strings in components are fixed in-place
- All three core transactional email templates use voseo throughout

---

### Track 3 — Hardcoded String Detection

#### Task Group 5: Hardcoded String Detection Script
**Dependencies:** None (can run in parallel with Groups 1–4)

- [x] 5.0 Complete the detection script
  - [x] 5.1 Write 2–3 focused tests for the detection script logic
    - Test that a TSX fixture containing a plain string literal longer than 3 chars with a space is detected
    - Test that a `className` value, `data-testid`, URL string, and import path are NOT detected (exclusion heuristics)
    - Place tests in `__tests__/scripts/detect-hardcoded-strings.test.ts` or `scripts/detect-hardcoded-strings.test.ts`
  - [x] 5.2 Create `scripts/detect-hardcoded-strings.ts`
    - Use the structure of `scripts/i18n-check.ts` as a model (Node `fs` + `path`, plain Bun/Node script, `main()` entry point)
    - The script is read-only — it must not modify any source files
    - Scan all `.tsx` and `.jsx` files under `features/` and `app/`
    - Extract string literals that appear to be user-visible UI text using these heuristics:
      - Length > 3 characters
      - Contains at least one space or letter
      - Not a `className` / `class` value
      - Not a `data-testid`, `id`, `aria-label` prop value where the value is a machine identifier
      - Not a URL or import path (starts with `/`, `http`, `./`, `../`, `@/`)
      - Not inside a translation call (`t(`, `useTranslations`, `getTranslations`)
    - Report format: one finding per line — `<relative-file-path>:<line-number>: "<detected-string>"`
    - Write the report to both stdout and `scripts/hardcoded-strings-report.txt`
    - Exit with code 0 regardless of findings (this is not a CI blocker)
  - [x] 5.3 Run the script and verify the report
    - Run `bun run scripts/detect-hardcoded-strings.ts`
    - Confirm `scripts/hardcoded-strings-report.txt` is created with the expected format
    - Do a spot-check: verify that the known hardcoded strings fixed in Group 4 (notification-bell, edit-profile-dialog) do NOT appear in the report (they were already fixed there, but confirming the script correctly identifies or skips already-i18n'd strings validates the heuristic)
  - [ ] 5.4 (Time-permitting) Migrate discovered strings to `messages/es.json`
    - Using the generated report, identify the highest-priority hardcoded strings not yet in i18n
    - Add new keys to `messages/es.json` following the existing nested key structure (e.g., under the relevant feature namespace)
    - Add matching English keys to `messages/en.json`
    - Replace in-component string literals with `useTranslations` calls using the new keys
    - After each batch of migrations, run `bun run scripts/i18n-check.ts` to confirm key parity is maintained
    - This sub-task is explicitly time-permitting; the report from 5.3 is the primary deliverable
  - [x] 5.5 Ensure Group 5 tests pass
    - Run ONLY the 2–3 tests written in 5.1
    - Do NOT run the full test suite at this stage

**Acceptance Criteria:**
- `scripts/detect-hardcoded-strings.ts` exists and is runnable via `bun run`
- `scripts/hardcoded-strings-report.txt` is generated with the one-finding-per-line format
- The script does not modify any source files
- The 2–3 tests written in 5.1 pass
- Script exits with code 0 regardless of findings (not a CI blocker)

---

### Final Review

#### Task Group 6: Test Review and Gap Analysis
**Dependencies:** Task Groups 1–5

- [x] 6.0 Review existing tests and fill critical gaps only
  - [x] 6.1 Review all tests written in Task Groups 1–5
    - Group 1 tests (2–4): `formatNumber` unit tests
    - Group 2 tests (2–4): currency display render tests
    - Group 3 tests (2–4): quantity/percentage display tests
    - Group 5 tests (2–3): detection script heuristic tests
    - Total existing tests: approximately 8–15 tests
  - [x] 6.2 Analyze coverage gaps for this sprint's feature scope only
    - Identify any critical display path that has no test: e.g., the checkout total display, analytics KPI render
    - Focus ONLY on gaps introduced by this sprint — do not assess the overall application test coverage
    - Prioritize integration-level gaps over unit-level gaps
  - [x] 6.3 Write up to 10 additional strategic tests to fill critical gaps
    - Maximum 10 new tests total — do not write exhaustive coverage
    - Suggested focus areas:
      - End-to-end smoke test: a checkout flow renders a formatted price correctly
      - Analytics KPI render: `formatNumber` is used and the output is locale-correct
      - `i18n-check` integration: editing `es.json` and verifying the check script still passes
    - Do NOT write tests for edge cases, performance, or accessibility
  - [x] 6.4 Run all feature-specific tests
    - Run tests from Groups 1, 2, 3, 5, and any added in 6.3
    - Expected total: approximately 18–25 tests maximum
    - Do NOT run the entire application test suite
    - Confirm all pass before closing the sprint

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 18–25 tests total)
- No more than 10 additional tests added in this group
- Critical display-layer workflows for this sprint are covered
- Testing is scoped exclusively to this sprint's changes

---

## Execution Order

Recommended implementation sequence:

1. **Group 1** — Utility Extension (`formatNumber`): unblocks Groups 2 and 3; can run immediately
2. **Group 4** — Voseo Copy Audit: no dependency on Track 1; can run in parallel with Group 1
3. **Group 5** — Detection Script: no dependency on any other group; can run in parallel with Groups 1 and 4
4. **Group 2** — Currency Display Migration: depends on Group 1
5. **Group 3** — Quantity & Percentage Display Migration: depends on Group 1
6. **Group 6** — Test Review & Gap Analysis: depends on Groups 1–5

Parallel opportunities:
- Groups 1, 4, and 5 can be worked simultaneously by different engineers
- Groups 2 and 3 can be worked simultaneously once Group 1 is complete

## Scope Reminders

These are the explicit non-negotiable rules for this sprint (re-stated for implementers):

- **Do NOT modify** any `toFixed(2)` call that produces a string stored in form state, fed to an API payload, or used in arithmetic — even if it looks like a display value
- **Do NOT modify** possessive `tu` ("tu tienda", "tu cuenta", "tu perfil") during the voseo audit — it is correct in Rioplatense
- **Do NOT wire** `scripts/detect-hardcoded-strings.ts` into CI or pre-commit hooks — that is deferred post-launch
- **Do NOT change** the `es-AR` locale or `ARS` currency code in the `formatCurrency` implementation
- **Do NOT migrate** lower-traffic email templates beyond the three core transactional ones (welcome, password recovery, order confirmation)
