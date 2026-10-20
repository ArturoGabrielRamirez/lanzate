# Task Breakdown: Batch Consumption Traceability

Read `spec.md` in this same folder first — it has the full context, problem statement, and architecture rationale. This file only has the exact mechanical steps.

All file paths are relative to the repo root (`E:\personal-dev\lanzate` / `E:/personal-dev/lanzate`).

---

## Task Group 1: Prisma Schema & Migration
**Dependencies:** None

- [ ] 1.0 Complete database schema changes and migration
  - [ ] 1.1 Open `prisma/schema.prisma`. Find the `BatchAdjustment` model (search for `model BatchAdjustment`). Immediately after its closing `}` and `@@map("batch_adjustments")` line, and before the comment `// ─── AI Assistant — Conversation and Message Persistence ──`, insert the new `BatchConsumption` model exactly as written in `spec.md`'s "New Prisma model" section (copy it verbatim — do not paraphrase the field names, types, or `@map` values).
  - [ ] 1.2 In the `ProductBatch` model, find this block:
    ```prisma
      adjustments    BatchAdjustment[] @relation("adjustment_batch")
      renewedByBatch BatchAdjustment[] @relation("adjustment_new_batch")
    ```
    Add a new line directly after it:
    ```prisma
      consumptions   BatchConsumption[]
    ```
  - [ ] 1.3 In the `OrderItem` model, find this block:
    ```prisma
      order              Order                  @relation(fields: [orderId], references: [id], onDelete: Cascade)
      fulfillment        OrderFulfillment       @relation(fields: [fulfillmentId], references: [id], onDelete: Restrict)
      product            Product                @relation(fields: [productId], references: [id], onDelete: Restrict)
      variant            ProductVariant?        @relation(fields: [variantId], references: [id], onDelete: Restrict)
      reservations       InventoryReservation[]
      inventoryMovements InventoryMovement[]    @relation("inventory_movement_order_item")
      reviews            ProductReview[]
    ```
    Add a new line directly after `reviews`:
    ```prisma
      batchConsumptions  BatchConsumption[]
    ```
  - [ ] 1.4 **Before generating the migration**, run `npx prisma migrate status` and read the output carefully. This dev database may be shared with other concurrent work — if it reports pending/unapplied migrations you did not expect, STOP and ask the user before proceeding (do not assume drift is obsolete or safe to ignore/reset).
  - [ ] 1.5 Generate the migration without applying it yet, so it can be reviewed:
    ```
    npx prisma migrate dev --create-only --name add_batch_consumption
    ```
  - [ ] 1.6 Open the generated SQL file under `prisma/migrations/<timestamp>_add_batch_consumption/migration.sql` and verify it contains exactly: a `CREATE TABLE "batch_consumptions"` with columns `id, batch_id, order_item_id, variant_id, branch_id, quantity_delta, created_at`, the three indexes (`batch_id`, `order_item_id`, and a composite on `(variant_id, branch_id)`), and two foreign keys — one to `product_batches(id)` with `ON DELETE RESTRICT`, one to `order_items(id)` with `ON DELETE CASCADE`. It must **not** modify any other existing table.
  - [ ] 1.7 Apply the migration and regenerate the Prisma client:
    ```
    npx prisma migrate dev
    npx prisma generate
    ```

**Acceptance criteria:**
- `schema.prisma` has the `BatchConsumption` model, plus the two new relation lines on `ProductBatch` and `OrderItem`.
- The migration is applied; `npx prisma migrate status` reports no pending migrations.
- `@prisma/client`'s generated types include `BatchConsumption` and `tx.batchConsumption` is a valid Prisma delegate (importing it in a `.ts` file and calling `.create(...)` type-checks).

---

## Task Group 2: `deductBatchInventoryFifo` — write the ledger row
**Dependencies:** Task Group 1

- [ ] 2.0 Update the FIFO deduction utility to accept an `orderItemId` and write one `BatchConsumption` row per batch it touches.
  - [ ] 2.1 Open `features/product-expiry/types/product-expiry.types.ts`. Find:
    ```ts
    export interface DeductBatchInventoryFifoParams {
      variantId: string;
      branchId: string;
      quantityToDeduct: number;
      tx: PrismaTransactionClient;
    }
    ```
    Replace with:
    ```ts
    export interface DeductBatchInventoryFifoParams {
      variantId: string;
      branchId: string;
      quantityToDeduct: number;
      /**
       * The OrderItem this deduction is fulfilling. Required at the type level,
       * but nullable at the value level: some reservation rows have no linked
       * OrderItem (see consumeOrderReservations caller). When null, stock is
       * still deducted from the batch as before — only the BatchConsumption
       * audit row is skipped (same "best effort, never block the sale"
       * philosophy already used throughout this file).
       */
      orderItemId: string | null;
      tx: PrismaTransactionClient;
    }
    ```
  - [ ] 2.2 Open `features/product-expiry/utils/deduct-batch-inventory-fifo.ts`. Update the function signature's destructuring (currently `{ variantId, branchId, quantityToDeduct, tx }`) to also destructure `orderItemId`:
    ```ts
    export async function deductBatchInventoryFifo({
      variantId,
      branchId,
      quantityToDeduct,
      orderItemId,
      tx,
    }: DeductBatchInventoryFifoParams): Promise<void> {
    ```
  - [ ] 2.3 Inside the existing `for (const batch of activeBatches) { ... }` loop, immediately after the `await updateBatchQuantityData(...)` call and before `remaining -= deducted`, insert:
    ```ts
        if (orderItemId) {
          await tx.batchConsumption.create({
            data: {
              batchId: batch.id,
              orderItemId,
              variantId,
              branchId,
              quantityDelta: deducted,
            },
          });
        }
    ```
  - [ ] 2.4 Update the file's top-of-file doc comment to mention the new side effect (one line is enough, e.g. add to the "Rules" list: "- Also writes a `BatchConsumption` audit row per batch touched, when `orderItemId` is provided."). Keep it terse — this codebase's convention is no multi-paragraph comments.

**Acceptance criteria:**
- `deductBatchInventoryFifo` compiles with the new required (but nullable) `orderItemId` param.
- When `orderItemId` is a non-null string and the deduction spans 2 batches, exactly 2 `BatchConsumption` rows are created, with `quantityDelta` summing to `quantityToDeduct`.
- When `orderItemId` is `null`, no `BatchConsumption` row is created, and the existing `ProductBatch.quantity` deduction behavior is unchanged (verify against existing test file below).

- [ ] 2.5 Extend `features/product-expiry/__tests__/deduct-batch-inventory-fifo.test.ts`. This file currently tests a **local pure-function simulation** (`simulateFifo`), not the real DB-backed function — it has no Prisma mocking at all. Extend `simulateFifo` to also return the consumption rows it would have written, and add one new test:
  - Change `simulateFifo`'s return type to `{ id: string; newQuantity: number; consumed: number }[]` (add `consumed: deducted` to each pushed update).
  - Update the existing 4 tests' assertions on `updates[i]` to also check `consumed` where it's meaningful (e.g. test 2's multi-batch span: `updates[0].consumed === 3`, `updates[1].consumed === 5`).
  - Add a 5th test: `'5 — total consumed across all touched batches always equals quantityToDeduct'` — run `simulateFifo` with a 3-batch scenario spanning all 3, and assert `updates.reduce((s, u) => s + u.consumed, 0) === quantityToDeduct`.

---

## Task Group 3: POS checkout — thread `orderItemId` through
**Dependencies:** Task Group 2

- [ ] 3.0 Make `createOrderItemsData` return the created rows (it currently returns `void`), so the POS transaction can correlate each cart line with its `OrderItem.id`.
  - [ ] 3.1 Open `features/sales/data/create-order-items.data.ts`. Change the import on line 1 from:
    ```ts
    import { Prisma } from '@prisma/client'
    ```
    to:
    ```ts
    import { Prisma, type OrderItem } from '@prisma/client'
    ```
  - [ ] 3.2 Change the function signature from:
    ```ts
    export async function createOrderItemsData(input: CreateOrderItemsDataInput): Promise<void> {
    ```
    to:
    ```ts
    export async function createOrderItemsData(input: CreateOrderItemsDataInput): Promise<OrderItem[]> {
    ```
  - [ ] 3.3 At the end of the function, replace:
    ```ts
    await tx.orderItem.createMany({ data: orderItemsData })
    ```
    with:
    ```ts
    return Promise.all(orderItemsData.map((data) => tx.orderItem.create({ data })))
    ```
    **Why this specific change and not just a `findMany` afterward:** `createMany` doesn't return created rows, and a `findMany` by `orderId` afterward has no reliable way to map results back to the original `items` array order (two items can be created in the same millisecond). `Promise.all` over individual `create()` calls resolves into an array in the exact same order as the input array, regardless of which promise's DB round-trip finishes first — so `createdItems[i]` is guaranteed to correspond to `orderItemsData[i]`. This exact pattern already exists elsewhere in this codebase: `features/storefront/orders/data/create-storefront-order.data.ts`, the `Promise.all(orderItemsData.map((data) => tx.orderItem.create({ data })))` line — mirror it, don't invent a new pattern.
  - [ ] 3.4 Update the function's doc comment: it currently doesn't mention a return value; add a line noting it now returns the created rows in input order, for callers that need to correlate `items[i]` with the created `OrderItem.id`.

- [ ] 3.5 Update the one real caller: `features/sales/services/pos-order-transaction.service.ts`.
  - [ ] 3.5.1 Find step 5 (currently):
    ```ts
        // 5. Create items with snapshots
        await createOrderItemsData({
          tx,
          orderId: createdOrder.id,
          items,
          pricesMap,
          fulfillmentMap,
        })
    ```
    Replace with:
    ```ts
        // 5. Create items with snapshots — createOrderItemsData returns the
        // created rows in the same order as `items` (see its own comment for
        // why this is safe), so FIFO batch deduction below can correlate each
        // cart line with its OrderItem.id.
        const createdOrderItems = await createOrderItemsData({
          tx,
          orderId: createdOrder.id,
          items,
          pricesMap,
          fulfillmentMap,
        })
    ```
  - [ ] 3.5.2 Find the FIFO deduction loop inside the `if (checkoutMode === 'PAID')` block (currently):
    ```ts
          // FIFO batch deduction: for products that track expiry, deduct from nearest-expiry batch first
          for (const item of items) {
            if (!item.variantId) continue

            // Check if variant's product tracks expiry
            const variant = await tx.productVariant.findUnique({
              where: { id: item.variantId },
              select: { product: { select: { tracksExpiry: true } } },
            })

            if (variant?.product.tracksExpiry === true) {
              try {
                await deductBatchInventoryFifo({
                  variantId: item.variantId,
                  branchId,
                  quantityToDeduct: item.quantity,
                  tx,
                })
              } catch (err) {
                if (err instanceof InsufficientBatchStockError) {
                  // Non-fatal: batch state may be out of sync with general inventory.
                  // Log warning but do NOT block the POS sale.
                  console.warn(
                    '[FIFO] Insufficient batch stock for variant',
                    item.variantId,
                    '—',
                    err.message,
                  )
                } else {
                  throw err
                }
              }
            }
          }
    ```
    Replace with (the only changes: `for...of` → indexed `for`, and passing `createdOrderItems[i].id` as `orderItemId`):
    ```ts
          // FIFO batch deduction: for products that track expiry, deduct from nearest-expiry batch first
          for (let i = 0; i < items.length; i++) {
            const item = items[i]
            if (!item.variantId) continue

            // Check if variant's product tracks expiry
            const variant = await tx.productVariant.findUnique({
              where: { id: item.variantId },
              select: { product: { select: { tracksExpiry: true } } },
            })

            if (variant?.product.tracksExpiry === true) {
              try {
                await deductBatchInventoryFifo({
                  variantId: item.variantId,
                  branchId,
                  quantityToDeduct: item.quantity,
                  orderItemId: createdOrderItems[i].id,
                  tx,
                })
              } catch (err) {
                if (err instanceof InsufficientBatchStockError) {
                  // Non-fatal: batch state may be out of sync with general inventory.
                  // Log warning but do NOT block the POS sale.
                  console.warn(
                    '[FIFO] Insufficient batch stock for variant',
                    item.variantId,
                    '—',
                    err.message,
                  )
                } else {
                  throw err
                }
              }
            }
          }
    ```
  - [ ] 3.5.3 Double-check: `items` (the function parameter from `orderInput`) and `createdOrderItems` (the new local var) must be the exact same array used to build `orderItemsData` inside `createOrderItemsData` — i.e. nothing between step 5 and step 6 may filter, sort, or otherwise reorder `items`. Re-read the full `createPosOrderTransaction` function body after your edit to confirm this holds (it does, as of this spec being written — just verify you haven't introduced a reorder).

**Acceptance criteria:**
- A POS sale (`checkoutMode: 'PAID'`) of a single expiry-tracked variant creates exactly one `BatchConsumption` row (or more if it spans multiple batches), with `orderItemId` pointing at the real `OrderItem.id` for that cart line.
- A POS sale with two different cart lines (two different `variantId`s, both expiry-tracked) creates `BatchConsumption` rows correctly attributed to each one's own `OrderItem.id` — not swapped.
- A POS sale with a custom item (`variantId: null`) does not throw and does not create any `BatchConsumption` row for that line (unchanged — the `if (!item.variantId) continue` guard already skips it).
- Existing POS order-creation tests (search for files under `features/sales/__tests__/` and `__tests__/` that exercise `createPosOrderTransaction` or mock `createOrderItemsData`) still pass. If any test mocks `createOrderItemsData` and asserts on its return value or asserts `tx.orderItem.createMany` was called, update the mock to return an array of fake `OrderItem` rows and/or assert `tx.orderItem.create` instead — grep for `createOrderItemsData` and `orderItem.createMany` across `__tests__/` before considering this task done.

---

## Task Group 4: Reservation consumption path — thread `orderItemId` through
**Dependencies:** Task Group 2

- [ ] 4.0 Update `features/sales/data/consume-order-reservations.data.ts` to pass the reservation's own `order_item_id` into `deductBatchInventoryFifo`.
  - [ ] 4.1 Find:
    ```ts
        if (variant?.product.tracksExpiry === true) {
          try {
            await deductBatchInventoryFifo({
              variantId: reservation.variant_id,
              branchId: reservation.branch_id,
              quantityToDeduct: reservation.quantity,
              tx,
            })
    ```
    Replace with:
    ```ts
        if (variant?.product.tracksExpiry === true) {
          try {
            await deductBatchInventoryFifo({
              variantId: reservation.variant_id,
              branchId: reservation.branch_id,
              quantityToDeduct: reservation.quantity,
              orderItemId: reservation.order_item_id,
              tx,
            })
    ```
    (`reservation` is typed `InventoryReservationRow` from `features/sales/types/inventory-reservation.types.ts`, which already has `order_item_id: string | null` — no type changes needed in this task group, this field already exists and is already populated by the raw `SELECT *` query in `listOrderReservations`.)
  - [ ] 4.2 No other change needed in this file — the rest of the `catch` block (the `InsufficientBatchStockError` non-fatal handling) is untouched.

**Acceptance criteria:**
- A storefront order (`RESERVED` → paid via MercadoPago webhook) for an expiry-tracked variant produces `BatchConsumption` row(s) once `consumeOrderReservations` runs, with `orderItemId` populated when the reservation has one.
- When `reservation.order_item_id` is `null` (two order items sharing the same variant — the existing "first wins" linking limitation in `create-storefront-order.data.ts` / `reserve-order-inventory.data.ts`), the sale still deducts batch stock correctly (unchanged behavior) and simply produces no `BatchConsumption` row for that call — this is the intended degraded-but-safe behavior from Task Group 2, not a bug to fix here.
- Existing tests for `consumeOrderReservations` / `restock-order-inventory` (`features/sales/__tests__/restock-order-inventory.test.ts` and any test file for reservation consumption) still pass.

---

## Task Group 5: Verification
**Dependencies:** Task Groups 1–4

- [ ] 5.0 Run the full check before calling this done:
  - [ ] 5.1 `npx tsc --noEmit` (or the project's existing typecheck script) — zero new errors introduced by this change. (Pre-existing unrelated errors noted elsewhere in this repo's CLAUDE.md are expected and not your concern.)
  - [ ] 5.2 Run the test suite covering `features/product-expiry/` and `features/sales/` (check `package.json` for the exact test command, likely `vitest` or `npm test`).
  - [ ] 5.3 Manually trace one end-to-end scenario by reading code (no DB access needed to verify logically): a POS sale of 2 units of an expiry-tracked variant that has two active batches (one with 1 unit left, nearest expiry; one with plenty) should produce 2 `BatchConsumption` rows for the same `orderItemId` — one with `quantityDelta: 1` against the near-expiry batch, one with `quantityDelta: 1` against the other. Confirm this by re-reading your edited `deduct-batch-inventory-fifo.ts` loop.

**Acceptance criteria for the whole spec:**
- All 4 task groups complete.
- No behavior change visible to a cashier or storefront buyer.
- `restock-order-inventory.data.ts` is untouched (out of scope, per `spec.md`).
- No UI files touched (out of scope, per `spec.md`).
