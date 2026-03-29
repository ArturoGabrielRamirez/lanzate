import { Prisma, type PrismaClient } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import type { InventoryReservationRow } from '@/features/sales/types/inventory-reservation.types'

type Tx = PrismaTransactionClient | PrismaClient

export async function listOrderReservations(
  tx: Tx,
  orderId: string,
  status?: 'ACTIVE' | 'RELEASED' | 'CONSUMED'
): Promise<InventoryReservationRow[]> {
  const whereStatus = status
    ? Prisma.sql` AND status = ${status}`
    : Prisma.empty

  const rows = await tx.$queryRaw<InventoryReservationRow[]>(
    Prisma.sql`SELECT * FROM inventory_reservations WHERE order_id = ${orderId}${whereStatus}`
  )

  return rows
}
