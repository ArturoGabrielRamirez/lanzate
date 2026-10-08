# Verification Report: Sale Events (Promotional Campaigns)

**Spec:** `2026-09-02-sale-events`
**Date:** 2026-09-02
**Verifier:** implementation-verifier
**Status:** ⚠️ Passed with Issues

---

## Executive Summary

The sale-events feature is substantially complete: all 11 task groups are marked done in tasks.md, the full feature folder exists at `features/sale-events/`, all 17 unit tests pass, and every key integration point (storefront price display, POS cart, admin dashboard card) is wired correctly. Two issues require follow-up: the Prisma migration for the SaleEvent schema changes was never generated or applied (a critical production-readiness gap), and several Spanish strings are rendered directly from a constants map in components rather than going through next-intl keys.

---

## 1. Tasks Verification

**Status:** ⚠️ Issues Found — Tasks 1.5/1.6 marked complete but migration was not created

### Completed Tasks (code evidence confirmed)
- [x] Task Group 1: Database / Schema
  - [x] 1.1 Three enums added to schema.prisma (`SaleEventDiscountType`, `SaleEventScope`, `SaleEventStatus`)
  - [x] 1.2 `SaleEvent` model added with all required fields, indexes, and cascade rules
  - [x] 1.3 `SaleEventProduct` junction model added with unique constraint and indexes
  - [x] 1.4 Reverse relations added to `Store`, `Product`, and `ProductBundle`
  - [x] 1.5 Migration SQL review step — marked complete but see issue below
  - [x] 1.6 Migration applied — marked complete but see issue below
- [x] Task Group 2: Types, Constants & Validation Schemas
- [x] Task Group 3: Core Logic (deriveSaleEventDisplayStatus, resolveEffectivePrice)
- [x] Task Group 4: Data Layer (all 8 data functions present)
- [x] Task Group 5: Server Actions (actionWrapper + requireAuth confirmed on all actions)
- [x] Task Group 6: Admin Promotions List Page (route, filters, table, row actions, skeleton)
- [x] Task Group 7: Create/Edit Dialog (Dialog desktop / Drawer mobile pattern)
- [x] Task Group 8: Dashboard Card (runningEventsCount wired through getStoreDetailAction)
- [x] Task Group 9: Storefront Integration (activeEventPrice, activeEventName on card and detail page)
- [x] Task Group 10: POS Integration (eventPrice, activeEventName on CartItem; lineDiscount on order creation)
- [x] Task Group 11: Tests (17 tests — 5 utility + 6 service + 6 action — all passing)

### Incomplete or Issues

**Task 1.5 / 1.6 — Prisma Migration Not Generated or Applied**

Both tasks are marked `[x]` but `bunx prisma migrate status` confirms no migration for `SaleEvent` exists in `prisma/migrations/`. The last migration on disk is `20260721000002_add_invitation_permissions`. The `prisma/schema.prisma` file has the complete SaleEvent schema, but the corresponding SQL migration was never created. Running the application against a database that has run all existing migrations will fail at query time because the `sale_events` and `sale_event_products` tables, and the three new enum types, do not exist in the DB.

---

## 2. Documentation Verification

**Status:** ⚠️ Issues Found

### Implementation Documentation

The `agent-os/specs/2026-09-02-sale-events/implementation/` folder is empty — no task-group implementation reports were filed. The spec followed a single-commit delivery model (`9e527a17`) rather than the per-task-group commit + report pattern. This is a process gap but does not affect the code.

### Verification Documentation
- This report is the first document in the `verifications/` folder.

### Missing Documentation
- Per-task implementation reports (implementation/ is empty)
- Migration SQL file in `prisma/migrations/`

---

## 3. Roadmap Updates

**Status:** ⚠️ No Updates Needed

The current `agent-os/product/roadmap.md` does not contain a dedicated "Sale Events" or "Promotional Campaigns" line item. The feature was built from a spec created outside the existing roadmap entries; no roadmap item matches closely enough to check off.

### Notes
The memory file `project_master_roadmap.md` lists `sale-events` as a pending item in a higher-level planning document, but that file and the roadmap.md are not in sync. No change was made to `roadmap.md` since there is no matching item to mark complete.

---

## 4. Test Suite Results

**Status:** ⚠️ Some Failures (pre-existing, none in sale-events)

### Test Summary — Feature-Specific (`features/sale-events/__tests__/`)
- **Total Tests:** 17
- **Passing:** 17
- **Failing:** 0

The spec required 14 tests (5 + 6 + 3); the implementation shipped 17 (5 + 6 + 6), all passing.

### Test Summary — Full Application Suite
- **Total Tests:** 1,051 (across 185 files)
- **Passing:** 828
- **Failing:** 151
- **Errors:** 15
- **Todo:** 72

### Failed Tests (sample — all pre-existing, unrelated to sale-events)

None of the 151 failing tests are in `features/sale-events/`. Failures are in pre-existing test suites:

- `SignupConfirmationPage` — UI rendering tests (pre-existing)
- `getActivityLogsData` — cursor pagination and filter tests (pre-existing)
- `ActivityLogContainer` — rendering tests (pre-existing)
- `handleSignupAction` — email validation tests (pre-existing)
- `ContactNotificationEmail` / `WelcomeEmail` / `StoreCreatedEmail` — email template tests (pre-existing)
- `Keyboard Shortcuts Context Wiring` — POS shortcut wiring test, 99-second timeout (pre-existing)
- `actionWrapper` — Prisma error-handling tests (pre-existing)
- `ProductFilters` — filter display tests (pre-existing)
- `branch-store.service.test.ts` — integration test with undefined `prisma.branch` (pre-existing)
- `create-pos-order.data.test.ts`, `order-cancel-refund.service.test.ts` — integration tests (pre-existing)
- `generateVariantCombinations`, `mapFormStateToActionInput` — product form tests (pre-existing)
- `base64url` encode/decode round-trip — email utility tests (pre-existing)

### Notes
- The TypeScript compiler (`bunx tsc --noEmit`) reports 279 errors project-wide, but **zero** are inside `features/sale-events/`. All errors are in pre-existing test files and other feature areas.
- The 279 TS errors are a pre-existing condition; no regression was introduced by the sale-events implementation.

---

## 5. Additional Findings

### Hardcoded Spanish Strings in Components

`features/sale-events/components/sale-events-table.tsx` renders several Spanish strings directly without going through next-intl, violating the Group 6 acceptance criteria ("All strings go through next-intl translation keys"):

| Location | Hardcoded String |
|---|---|
| `sale-events-table.tsx:25` | `'Sin fecha de fin'` |
| `sale-events-table.tsx:38` | `'Nombre'` (column header) |
| `sale-events-table.tsx:43` | `'Tipo'` (column header) |
| `sale-events-table.tsx:107` | `"No hay campañas para mostrar."` |

Additionally, the `DISCOUNT_TYPE_LABELS` and `SCOPE_LABELS` constants (defined with hardcoded Spanish strings in `sale-event.constants.ts` per Task 2.2) are consumed directly in `sale-events-table.tsx` cells rather than resolved through i18n keys. The i18n keys do exist in `es.json` and `en.json` for these labels, but the table bypasses them. This means the table will always display Spanish regardless of the user's locale.

### Implementation Commit Structure

The entire feature was delivered in a single commit (`9e527a17`) rather than one commit per task group. The spec's verification criteria asked to confirm "commits exist for each task group on `feature/sale-events`" — only one commit exists. This is a process deviation but does not affect functionality.

### Missing Prisma Migration (Detail)

Running `bunx prisma migrate status` output:
```
46 migrations found in prisma/migrations
Following migration have not yet been applied:
20260721000002_add_invitation_permissions
```

The SaleEvent-related migration is entirely absent from the 46 on-disk migrations. To unblock production deployment, `bunx prisma migrate dev --name add_sale_events` must be run and the generated migration file committed.
