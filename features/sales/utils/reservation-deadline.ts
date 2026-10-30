import type { ReservationDeadlineSettings } from '@/features/sales/types/order-stock.types'

/**
 * When an online order's reservation stops holding stock (block 3, C4):
 * Mercado Pago gets minutes (the same as its payment link), every other
 * method hours (pay at pickup, transfer, cash). Per-store settings.
 */
export function reservationDeadline(method: string | null | undefined, settings: ReservationDeadlineSettings, now = new Date()): Date {
  const ms =
    method === 'MERCADOPAGO'
      ? settings.reservationMinutesMercadoPago * 60 * 1000
      : settings.reservationHoursOther * 60 * 60 * 1000
  return new Date(now.getTime() + ms)
}
