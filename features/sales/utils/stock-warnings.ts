import type { StockWarning } from '@/features/sales/types/order-stock.types'

/**
 * Get Stock Warnings
 *
 * The stock notes a sale left on its order (NOTE_ADDED events with
 * metadata.stockWarnings, written by deductOrderStockData, point 11): expired
 * units sold, lots or stock that couldn't cover the sale.
 */
export function getStockWarnings(events: Array<{ type: string; metadata: unknown }>): StockWarning[] {
  return events.flatMap((event) => {
    if (event.type !== 'NOTE_ADDED' || !event.metadata || typeof event.metadata !== 'object') return []
    const warnings = (event.metadata as { stockWarnings?: unknown }).stockWarnings
    return Array.isArray(warnings) ? (warnings as StockWarning[]) : []
  })
}
