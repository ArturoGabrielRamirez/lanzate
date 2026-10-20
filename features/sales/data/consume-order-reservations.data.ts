import { Prisma, type PrismaClient } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import { deductBatchInventoryFifo, InsufficientBatchStockError } from '@/features/product-expiry/utils/deduct-batch-inventory-fifo'
import { consumeReservationById } from '@/features/sales/data/consume-reservation-by-id.data'
import { listOrderReservations } from '@/features/sales/data/list-order-reservations.data'

type Tx = PrismaTransactionClient | PrismaClient

export async function consumeOrderReservations(tx: Tx, orderId: string): Promise<void> {
  const reservations = await listOrderReservations(tx, orderId, 'ACTIVE')

  for (const reservation of reservations) {
    await tx.$executeRaw(
      Prisma.sql`SELECT 1 FROM variant_inventory WHERE variant_id = ${reservation.variant_id} AND branch_id = ${reservation.branch_id} FOR UPDATE`
    )

    const inventory = await tx.variantInventory.findUnique({
      where: {
        variantId_branchId: {
          variantId: reservation.variant_id,
          branchId: reservation.branch_id,
        },
      },
      select: { quantity: true },
    })

    const available = inventory?.quantity ?? 0
    if (available < reservation.quantity) {
      throw new Error(
        `Insufficient stock to consume reservation for variant ${reservation.variant_id} at branch ${reservation.branch_id}. Available: ${available}, Reserved: ${reservation.quantity}`
      )
    }

    await tx.variantInventory.update({
      where: {
        variantId_branchId: {
          variantId: reservation.variant_id,
          branchId: reservation.branch_id,
        },
      },
      data: { quantity: { decrement: reservation.quantity } },
    })

    await tx.inventoryMovement.create({
      data: {
        variantId: reservation.variant_id,
        branchId: reservation.branch_id,
        type: 'SALE_DEDUCT',
        quantityDelta: -reservation.quantity,
        orderId,
        createdByUserId: null,
      },
    })

    // Mirrors the FIFO deduction done for checkoutMode='PAID' in
    // pos-order-transaction.service.ts — reservation-based sales (seña,
    // storefront) are the only deduction path that used to skip this
    // entirely (docs/inventory-sale-deduction.md hallazgo 4).
    const variant = await tx.productVariant.findUnique({
      where: { id: reservation.variant_id },
      select: { product: { select: { tracksExpiry: true } } },
    })

    if (variant?.product.tracksExpiry === true) {
      try {
        await deductBatchInventoryFifo({
          variantId: reservation.variant_id,
          branchId: reservation.branch_id,
          quantityToDeduct: reservation.quantity,
          orderItemId: reservation.order_item_id,
          tx,
        })
      } catch (err) {
        if (err instanceof InsufficientBatchStockError) {
          // Non-fatal: batch state may be out of sync with general inventory.
          // Log warning but do NOT block reservation consumption.
          console.warn(
            '[FIFO] Insufficient batch stock for variant',
            reservation.variant_id,
            '—',
            err.message,
          )
        } else {
          throw err
        }
      }
    }

    await consumeReservationById(tx, reservation.id)
  }
}
