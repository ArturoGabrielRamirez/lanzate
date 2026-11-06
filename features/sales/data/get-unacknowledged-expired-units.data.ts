import type { PrismaTransactionClient } from '@/features/global/types'
import type { StockWarning } from '@/features/sales/types/order-stock.types'
import { getStockWarnings } from '@/features/sales/utils/stock-warnings'

/** Marks, on a NOTE_ADDED event, that someone handing the goods over saw the expired units (bloque 5, M10). */
export const EXPIRED_UNITS_ACKNOWLEDGED_KEY = 'expiredUnitsAcknowledged'

/**
 * Get Unacknowledged Expired Units Data (bloque 5, M10)
 *
 * Units from expired lots an order took that nobody in the store confirmed:
 * taken by a Mercado Pago payment, an offline replay or a later payment of an
 * order already picked up, and not yet acknowledged when handing it over. A
 * cashier's confirmation at the POS (`confirmed: true`) or a later
 * acknowledgement event clears them.
 */
export async function getUnacknowledgedExpiredUnitsData(
  tx: PrismaTransactionClient,
  orderId: string,
): Promise<Array<{ productName: string; quantity: number }>> {
  const events = await tx.orderEvent.findMany({
    where: { orderId, type: 'NOTE_ADDED' },
    select: { type: true, metadata: true },
    orderBy: { createdAt: 'asc' },
  })

  const acknowledged = events.some(
    (event) => !!event.metadata && typeof event.metadata === 'object' && EXPIRED_UNITS_ACKNOWLEDGED_KEY in event.metadata,
  )
  if (acknowledged) return []

  return getStockWarnings(events)
    .filter((w): w is Extract<StockWarning, { code: 'EXPIRED_UNITS_SOLD' }> => w.code === 'EXPIRED_UNITS_SOLD' && !w.confirmed)
    .map((w) => ({ productName: w.productName, quantity: w.quantity }))
}

/** "Yogur (2), Leche (1)" — how the expired units read in a message. */
export function describeExpiredUnits(units: Array<{ productName: string; quantity: number }>): string {
  return units.map((u) => `${u.productName} (${u.quantity})`).join(', ')
}
