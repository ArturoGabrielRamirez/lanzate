# Spec: Batch Consumption Traceability

## Context (read this first — you have no prior context on this conversation)

This is a Next.js 15 App Router + TypeScript + Prisma (PostgreSQL) project ("lanzate"). It has a POS (point of sale) and a storefront (online store), both of which create `Order` / `OrderItem` rows and deduct stock when a sale is paid.

There are **two parallel stock systems** in this codebase:

1. **`VariantInventory`** — aggregate stock per `(variantId, branchId)`. This is the "real" stock count shown everywhere in the UI. Every sale deducts from this.
2. **`ProductBatch`** — individual stock lots with an `expiryDate`, used only for products where `Product.tracksExpiry === true`. When such a product is sold, stock is *also* deducted from the batch(es) with the nearest `expiryDate` first (FEFO — First-Expired-First-Out), via `deductBatchInventoryFifo` (`features/product-expiry/utils/deduct-batch-inventory-fifo.ts`). This deduction is **best-effort and non-blocking**: if batch stock doesn't cover the requested quantity, it logs a warning and does **not** fail the sale (batch stock is allowed to drift from `VariantInventory`).

## Problem

`deductBatchInventoryFifo` decrements `ProductBatch.quantity` but **does not record which batch(es) were consumed by which sale**. There is no `OrderItem` ↔ `ProductBatch` link anywhere in the schema. This means:

- You cannot answer "which lot did order #4521 come from?" (needed for recalls, complaints, audits).
- `features/sales/data/restock-order-inventory.data.ts` has a documented, deliberately-accepted gap (see its comment at lines 58-68): when an order with an expiry-tracked item is cancelled/refunded, it **cannot** restock the correct `ProductBatch` back, because it has no record of which batch the sale took from. It only restocks the aggregate `VariantInventory` and logs a warning. Synthesizing a batch with an invented `expiryDate` was explicitly rejected as worse than doing nothing.

## Goal of this spec

Add an immutable ledger table, `BatchConsumption`, that records every `(ProductBatch, OrderItem, quantity)` tuple at the moment `deductBatchInventoryFifo` runs. This is the **write path only**.

## Explicitly out of scope for this spec

- **Using the new data to fix the restock gap** (teaching `restock-order-inventory.data.ts` to restock the correct batch on cancel/refund). This is a natural follow-up once the ledger exists, but is a separate change with its own idempotency design (partial refunds, proportional restock across multiple consumed batches) and is **not** part of this spec. Do not touch `restock-order-inventory.data.ts`.
- **Any UI** (showing batch provenance on an order detail page, or sales history on a batch detail page). Not part of this spec.
- **Any change to POS or storefront UX.** The cashier/buyer flow is completely unaffected — this is a backend audit-trail addition only.
- **Backfilling historical sales.** There is no way to reconstruct which batch a past sale consumed (the old code never recorded it). The ledger starts empty from the moment this ships.

## Architecture decision: why a signed ledger instead of a lookup/mutable table

`BatchConsumption.quantityDelta` is a **signed integer**, always positive for now (only `deductBatchInventoryFifo` writes to this table in this spec). This mirrors the existing `InventoryMovement.quantityDelta` convention used elsewhere in this codebase (`prisma/schema.prisma`, `model InventoryMovement`). Rows are **never updated**, only inserted. The reason to commit to the signed-ledger shape now (even though nothing writes a negative value yet) is so that the future restock/reversal feature (explicitly out of scope above) can insert a negative-`quantityDelta` row against the same `(batchId, orderItemId)` pair instead of requiring a schema change later.

## New Prisma model

Add to `prisma/schema.prisma`, directly after the `BatchAdjustment` model (which ends right before the `// ─── AI Assistant — Conversation and Message Persistence ──` comment):

```prisma
/**
 * BatchConsumption
 * Immutable ledger of which ProductBatch(es) fulfilled which OrderItem, and how much.
 * Written by deductBatchInventoryFifo at sale time (positive quantityDelta).
 * Rows are never mutated — a future reversal (cancel/refund) would insert a new
 * row with a negative quantityDelta against the same (batchId, orderItemId) pair,
 * mirroring the InventoryMovement ledger convention. Reversal writing is NOT part
 * of this change — see restock-order-inventory.data.ts, which is untouched here.
 */
model BatchConsumption {
  id          String @id @default(cuid())
  batchId     String @map("batch_id")
  orderItemId String @map("order_item_id")

  // Denormalized (same convention as InventoryMovement.variantId/branchId) so
  // "what sold from this batch" can be queried without joining through
  // OrderItem → Order → Fulfillment.
  variantId String @map("variant_id")
  branchId  String @map("branch_id")

  // Signed ledger entry. Always positive in this spec; negative values are
  // reserved for a future reversal feature (out of scope here).
  quantityDelta Int @map("quantity_delta")

  createdAt DateTime @default(now()) @map("created_at")

  // Relations
  batch     ProductBatch @relation(fields: [batchId], references: [id], onDelete: Restrict)
  orderItem OrderItem    @relation(fields: [orderItemId], references: [id], onDelete: Cascade)

  @@index([batchId])
  @@index([orderItemId])
  @@index([variantId, branchId])
  @@map("batch_consumptions")
}
```

`onDelete: Restrict` on `batch` matches the existing philosophy stated in `ProductBatch`'s own doc comment ("quantity = 0 means exhausted but kept for audit continuity" — batches are never hard-deleted, so this should never actually fire). `onDelete: Cascade` on `orderItem` matches `OrderItem.order`'s own cascade convention.

## Call sites that need to pass `orderItemId` into `deductBatchInventoryFifo`

There are exactly two places in the codebase that call `deductBatchInventoryFifo` (verified by grep — do not assume there are more without re-checking):

1. `features/sales/services/pos-order-transaction.service.ts` — inside `createPosOrderTransaction`, `checkoutMode === 'PAID'` branch. This is the normal POS "pagar ahora" flow.
2. `features/sales/data/consume-order-reservations.data.ts` — inside `consumeOrderReservations`, called when a `RESERVED` order's payment is captured (storefront MercadoPago webhook, or POS seña completion).

Both are detailed with exact diffs in `tasks.md`.
