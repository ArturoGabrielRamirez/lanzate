import { Prisma, type PrismaClient } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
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

    await consumeReservationById(tx, reservation.id)
  }
}
