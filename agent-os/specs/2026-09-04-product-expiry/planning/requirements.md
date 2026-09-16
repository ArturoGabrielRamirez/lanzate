# Spec Requirements: Product Expiry

## Initial Description

Vencimiento de productos por lote/variante con alertas al comerciante. El comerciante puede registrar fechas de vencimiento por lote o por variante, configurar umbrales de alerta (ej. "avisar 7 días antes"), y recibir notificaciones cuando un producto está próximo a vencer o ya venció. Panel de gestión en el admin para ver el estado de vencimiento del inventario. Posible integración con el POS para advertir al cajero si intenta vender un producto vencido.

---

## Requirements Discussion

### First Round Questions

**Q1:** Should expiry be tracked per-batch (multiple intake dates per variant/branch) or per-variant (a single expiry date per variant)?
**Answer:** V1 implements a `ProductBatch` model with quantity, expiryDate, and optional batchCode. This allows multiple expiration dates for the same variant/branch based on stock intake dates.

**Q2:** Should the alert threshold (e.g. 7 days) be configured globally at the store level, or overridable per product?
**Answer:** Store-level default threshold stored in `StoreAlertSettings` (e.g. 7 days before expiry), with an optional per-product override threshold for specific items that need different lead time.

**Q3:** What should happen in the POS when a cashier tries to sell an expired or near-expiry item — block the sale, warn and allow, or do nothing?
**Answer:** Non-blocking visual warning banner on the item line in POS. Cashiers are notified but can proceed with the sale if operationally needed. No hard blocks.

**Q4:** Should expired products be auto-hidden in the storefront, or should visibility be a manual merchant decision?
**Answer:** Admin highlights expired batches with red "Vencido" badges and near-expiry with yellow badges. Storefront visibility remains unchanged — no auto-hiding. The merchant decides what manual actions or promotions to take.

**Q5:** Should expiry tracking be opt-in per product, or enabled for all products by default?
**Answer:** Opt-in toggle per product (`tracksExpiry: boolean`, default false). Only activated for perishable inventory to avoid noise for non-perishable items.

**Q6:** Where should the batch/expiry management UI live — inside the product detail page, a separate operations page, or both?
**Answer:** Both. A global Operations View at `/stores/[subdomain]/operations/expiry` for store-wide batch monitoring across all products, PLUS a dedicated "Lotes y Vencimientos" tab inside the product/variant detail page.

**Q7:** When a sale reduces inventory, should the system automatically deduct from the batch with the closest expiry date (FIFO), or should the cashier pick which batch to deduct from?
**Answer:** Automatic FIFO (First-In, First-Out). Sales automatically deduct stock from the batch with the closest expiry date. No cashier interaction required for batch selection.

**Q8:** What is explicitly out of scope for V1?
**Answer:** Manual batch selection during POS checkout; automatic product removal or hiding in Storefront; full supplier traceability / RNE-RNPA registration; automatic creation of SaleEvents upon expiration.

### Additional Scope: Batch Adjustment Flow (Baja por Vencimiento / Merma)

**Q9:** What happens to expired batches — are they deleted, archived, or does a workflow register the outcome?
**Answer:** Expired batches are NOT deleted directly. A "Batch Adjustment" action is registered, classifying the outcome with one of three types:
- `PERDIDA_TOTAL`: Product is discarded; financial loss (cost) is recorded against the store.
- `RECLAMO_PROVEEDOR`: Batch enters a pending-supplier-credit state awaiting resolution.
- `RENOVADO`: Supplier replaces expired units with a new batch at no cost; inventory value is maintained.

### Additional Scope: Security, Roles & Audit Log

**Q10:** Who can confirm a write-off or batch adjustment, and is there an audit trail?
**Answer:**
- **Cashiers / Employees**: Can only "Report Batch for Review" — they flag a batch but cannot finalize the outcome.
- **Admin / Owner**: Required to confirm loss, approve write-off, or register supplier claim/renewal.
- **Audit Log**: Immutable history of every adjustment stored — who reported, who approved, reason, batch reference, cost amount involved.

---

### Existing Code to Reference

**Similar Features Identified:**

- Feature: Sale Events (Campañas Promocionales) — Path: `features/sale-events/`
  - Pattern reference for feature-based structure with actions, components, constants, types.
  - Row actions pattern (`sale-event-row-actions.tsx`) to model batch row actions.
  - Dialog-based create/edit flows to replicate for batch entry and adjustment flows.

- Feature: Inventory / Products — Path: `features/products/`, `features/inventory/`
  - Existing product variant model and inventory tracking to extend with `tracksExpiry` and `ProductBatch`.
  - Branch-scoped stock queries to inform FIFO deduction logic.

- Feature: POS — Path: `features/pos/` (or equivalent)
  - Item line rendering to extend with near-expiry/expired visual warning banner.
  - Should not disrupt checkout flow — warning must be additive, non-blocking.

- Feature: Operations / Activity — Path: `features/operations/` or `features/activity/`
  - Reference for the `/stores/[subdomain]/operations/` route namespace.
  - Activity feed / audit log patterns may be reusable for the immutable BatchAdjustment audit log.

- Feature: Store Settings — Path: `features/store-settings/` or `features/settings/`
  - `StoreAlertSettings` table likely extends or is co-located with existing store configuration models.

---

## Visual Assets

### Files Provided:
No visual assets provided.

### Visual Insights:
Not applicable — no visual files were found in `agent-os/specs/2026-09-04-product-expiry/planning/visuals/`.

---

## Requirements Summary

### Functional Requirements

**Product Configuration**
- Add `tracksExpiry: boolean` field to the Product model (default: false).
- When `tracksExpiry` is true, the product/variant detail page shows a "Lotes y Vencimientos" tab.
- Merchants can create, view, and edit batches from this tab.

**ProductBatch Model**
- Fields: `id`, `productId`, `variantId` (nullable), `branchId`, `batchCode` (optional string), `quantity`, `expiryDate`, `receivedAt`, `createdAt`, `updatedAt`.
- A product/variant/branch combination can have multiple active batches.

**Alert Threshold Configuration**
- `StoreAlertSettings` model gets an `expiryAlertDaysThreshold` field (integer, default 7).
- Product model gets an optional `expiryAlertDaysOverride` (nullable integer) for per-product threshold.
- When the override is set, it takes precedence over the store default for that product.

**Expiry Status Classification**
- `EXPIRED`: batch `expiryDate` is in the past.
- `NEAR_EXPIRY`: batch `expiryDate` is within the effective alert threshold from today.
- `OK`: batch `expiryDate` is beyond the threshold.

**Global Operations View (`/stores/[subdomain]/operations/expiry`)**
- Table of all batches across all products/variants/branches with expiry status badges.
- Filterable by status (Vencido / Próximo / OK), branch, and product category.
- Red "Vencido" badge for expired batches; yellow "Próximo a Vencer" badge for near-expiry batches.
- From each row, employees with appropriate permissions can "Report Batch for Review"; admins/owners can trigger a Batch Adjustment.

**Product/Variant Detail Tab ("Lotes y Vencimientos")**
- List of all batches for that product/variant scoped to the current branch context.
- Inline add-batch form: batchCode (optional), quantity, expiryDate, receivedAt.
- Status badges per batch row.
- Row action: "Reportar para revisión" (all roles) or "Registrar baja" (admin/owner only).

**Inventory Deduction — Automatic FIFO**
- When a sale is processed (POS or online order), the system deducts stock from the batch with the nearest `expiryDate` first.
- If a batch is exhausted, deduction continues to the next nearest-expiry batch.
- FIFO logic is automatic; no cashier input required.

**POS Warning Integration**
- When an item in the POS cart has an active batch that is expired or near-expiry, display a non-blocking inline warning banner on that item's line.
- Warning text distinguishes between "Vencido" and "Próximo a Vencer".
- Cashier can dismiss or ignore the warning and proceed with checkout normally.

**Batch Adjustment Flow (`BatchAdjustment` model)**
- Fields: `id`, `batchId`, `type` (enum: `PERDIDA_TOTAL` | `RECLAMO_PROVEEDOR` | `RENOVADO`), `reportedBy` (userId), `approvedBy` (nullable userId), `reason` (text), `costAmount` (decimal, nullable), `newBatchId` (nullable, for `RENOVADO` links to replacement batch), `createdAt`, `approvedAt` (nullable).
- Employees can submit a report (creates a `BatchAdjustment` in pending state).
- Admins/owners review pending adjustments and confirm the outcome, selecting the adjustment type.
- On confirmation of `PERDIDA_TOTAL`: batch quantity is zeroed, cost amount recorded.
- On confirmation of `RECLAMO_PROVEEDOR`: batch enters a "pending credit" holding status.
- On confirmation of `RENOVADO`: original batch is closed and a new replacement batch is created and linked.

**Audit Log**
- Every `BatchAdjustment` record serves as the immutable audit entry.
- Stores: reporter userId, approver userId, timestamp of report, timestamp of approval, adjustment type, reason text, batch reference, and cost amount.
- Audit records are never deleted or modified after approval.

**Notifications / Alerts**
- System detects near-expiry and expired batches (via scheduled check or query on page load).
- Merchant-facing alert surface (admin dashboard or notification feed) lists affected batches.
- Alert threshold uses the effective per-product override or store default.

---

### Reusability Opportunities

- **Row action pattern**: Model `BatchAdjustmentRowActions` after `sale-event-row-actions.tsx` in `features/sale-events/`.
- **Dialog flows**: Create/edit batch dialogs follow the same Dialog-based pattern as `create-sale-event-dialog.tsx` and `edit-sale-event-dialog.tsx`.
- **Badge components**: Reuse or extend existing status badge components (Vencido = destructive variant, Próximo = warning/yellow variant) already used across the admin UI.
- **Operations route namespace**: Slot `/operations/expiry` alongside any existing `/operations/` pages.
- **Activity/audit feed**: Investigate `features/activity/` or similar for a reusable immutable log list component.
- **Store settings extension**: Extend existing store settings data layer to add `expiryAlertDaysThreshold` rather than creating a separate settings table if one already exists.
- **i18n keys**: Follow the pattern established in `features/sale-events/constants/messages.ts` for a `features/product-expiry/constants/messages.ts` file with all translatable strings.

---

### Scope Boundaries

**In Scope:**
- `ProductBatch` model: id, productId, variantId, branchId, batchCode (optional), quantity, expiryDate, receivedAt.
- `tracksExpiry` boolean field on Product model.
- `expiryAlertDaysThreshold` on `StoreAlertSettings`; `expiryAlertDaysOverride` nullable on Product.
- `BatchAdjustment` model with enum type (`PERDIDA_TOTAL`, `RECLAMO_PROVEEDOR`, `RENOVADO`), reporter, approver, reason, costAmount, timestamps.
- Immutable audit log derived from `BatchAdjustment` records.
- Global Operations View at `/stores/[subdomain]/operations/expiry`.
- "Lotes y Vencimientos" tab inside product/variant detail page.
- Expiry status classification: EXPIRED, NEAR_EXPIRY, OK — with red/yellow badges in admin.
- Non-blocking POS warning banner for expired and near-expiry batches.
- Automatic FIFO deduction logic on sale processing.
- Role-based permissions: employees report, admins/owners approve adjustments.
- Full i18n (Spanish/English) for all new strings.
- Rioplatense voseo conventions in `es.json` consistent with project convention.

**Out of Scope (V1):**
- Manual batch selection during POS checkout by cashier.
- Automatic product hiding or removal from the Storefront when a batch expires.
- Full supplier traceability (RNE-RNPA registration, supplier master records).
- Automatic creation of SaleEvents (promotional campaigns) triggered by batch expiry.
- Push/email notifications for expiry alerts (alerts are in-app only for V1).
- PDF or CSV export of expiry reports.

---

### Technical Considerations

- **ORM**: All new models defined via Prisma schema; migrations follow project migration conventions (sequential numbered files).
- **Server Actions**: All mutations (create batch, submit adjustment, approve adjustment) implemented as Next.js Server Actions in `features/product-expiry/actions/`.
- **Data queries**: Expiry status computed via date comparison in Prisma queries; effective threshold resolved in query layer (per-product override ?? store default).
- **FIFO deduction**: Implemented in a shared service/utility within the feature, called by both POS and order processing paths. Must be transactional to avoid race conditions on concurrent sales.
- **Role enforcement**: Admin/owner check on `approveAdjustment` action using existing RBAC permission helpers.
- **Type definitions**: All prop types, model types, and enum types placed in `features/product-expiry/types/` barrel — never inline.
- **No classes**: All logic in plain functions per project convention.
- **Imports**: All internal imports use `@/` alias per project convention.
- **Framework**: Next.js App Router, React Server Components for data pages, Server Actions for mutations, shadcn/ui + Tailwind for UI, Prisma for DB access, next-intl for i18n.
