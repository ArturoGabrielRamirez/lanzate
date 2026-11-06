import { Prisma, type PrismaClient } from '@prisma/client'
import { nanoid } from 'nanoid'

import type { PrismaTransactionClient } from '@/features/global/types'
import type { CreateInventoryReservationInput } from '@/features/sales/types/inventory-reservation.types'

type Tx = PrismaTransactionClient | PrismaClient

export async function createInventoryReservation(
  tx: Tx,
  input: CreateInventoryReservationInput
): Promise<string> {
  const id = nanoid()
  const orderItemId = input.orderItemId ?? null

  await tx.$executeRaw(
    Prisma.sql`INSERT INTO inventory_reservations (id, order_id, order_item_id, branch_id, variant_id, quantity, status, created_at, expires_at) VALUES (${id}, ${input.orderId}, ${orderItemId}, ${input.branchId}, ${input.variantId}, ${input.quantity}, 'ACTIVE', NOW(), ${input.expiresAt ?? null})`
  )

  return id
}
