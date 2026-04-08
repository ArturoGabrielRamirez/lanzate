'use server'

import { revalidatePath } from 'next/cache'

import { requireAuth } from '@/features/auth/utils'
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import {
  ORDER_ERROR_MESSAGES,
  ORDER_SUCCESS_MESSAGES,
} from '@/features/sales/constants/messages'
import { posOrderSchema } from '@/features/sales/schemas/order-creation.schema'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import type { PosOrderInput, PosOrderResult } from '@/features/sales/types'

/**
 * Create POS Order Action
 *
 * Entry point para crear una orden de POS. Valida autenticación + schema Yup,
 * luego delega al service que ejecuta la transacción completa.
 *
 * ─── checkoutMode ──────────────────────────────────────────────────────────
 *
 * 'PAID' (default)
 *   Pago capturado al instante. Stock deducido. Fulfillment completado (PICKUP inmediato).
 *   Si no se proveen `payments[]`, se crea un pago CASH por el total completo.
 *   Resultado: lifecycleStatus=COMPLETED, paymentStatus=PAID
 *
 * 'UNPAID'
 *   Orden guardada abierta. Sin movimiento de stock. Sin pago registrado.
 *   Útil para órdenes "a cuenta" que se completan en otro momento.
 *   Resultado: lifecycleStatus=OPEN, paymentStatus=UNPAID
 *
 * 'RESERVED'
 *   Crea InventoryReservations (soft hold) — no deduce stock de variantInventory.
 *   Opcionalmente acepta `payments[]` para registrar una seña/anticipo (pago parcial).
 *   Resultado: lifecycleStatus=OPEN, paymentStatus=UNPAID | PARTIALLY_PAID
 *
 * 'PREORDER'
 *   Para productos que aún no tienen stock en el local.
 *   Acepta `payments[]` (captura pago sin tocar inventario).
 *   Fulfillment queda en AWAITING_STOCK hasta que el stock llegue.
 *   Resultado: lifecycleStatus=OPEN, paymentStatus=PAID | UNPAID
 *
 * 'QUOTE'
 *   Cotización sin efectos en inventario ni pagos.
 *   Opcionalmente `quoteExpiresAt` para expiración automática.
 *   Resultado: lifecycleStatus=QUOTE, paymentStatus=UNPAID
 *
 * ─── fulfillmentType ───────────────────────────────────────────────────────
 *
 * 'PICKUP' (default)
 *   Retiro en el local. Con PAID sin scheduledFor → fulfillment COMPLETED/PICKED_UP.
 *   Con scheduledFor → fulfillment PENDING/IN_PREPARATION.
 *   `pickupBranchId` permite retiro en una sucursal distinta a la de venta.
 *
 * 'DELIVERY'
 *   Envío a domicilio. Requiere `deliveryAddress`. Fulfillment PENDING/AWAITING_COURIER.
 *
 * ─── payments[] ────────────────────────────────────────────────────────────
 *
 * Array de métodos de pago para dividir el cobro:
 *   { method: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER' | 'ACCOUNT', amount: number }
 * 'ACCOUNT' → cargo a cuenta corriente del cliente.
 * Si checkoutMode='PAID' y no se provee payments[], se asume CASH por el total.
 *
 * ─── items[] ───────────────────────────────────────────────────────────────
 *
 * Cada item puede ser:
 * - Variante de producto: { variantId, productId, quantity, price }
 *   El precio lo determina el servidor (precio DB, o promotionalPrice si existe).
 *   El `price` del cliente es ignorado para items con variantId.
 * - Item libre (sin variante): { variantId: null, productId, quantity, price, customUnitPrice }
 *   `customUnitPrice` es el precio que ingresa el cajero.
 *
 * ─── Offline idempotency ───────────────────────────────────────────────────
 *
 * `clientReferenceId` (UUID generado en el cliente) garantiza idempotencia.
 * Si la orden ya existe con ese ID, se retorna la orden existente sin crear duplicado.
 * Usar junto con una cola offline para sincronizar ventas tomadas sin internet.
 *
 * ─── Ejemplos de uso ───────────────────────────────────────────────────────
 *
 * // Venta normal (efectivo, retiro inmediato)
 * createPosOrderAction({ storeId, branchId, items, checkoutMode: 'PAID' })
 *
 * // Pago dividido (efectivo + tarjeta)
 * createPosOrderAction({ storeId, branchId, items, checkoutMode: 'PAID',
 *   payments: [{ method: 'CASH', amount: 500 }, { method: 'CARD', amount: 300 }] })
 *
 * // Cargo a cuenta corriente
 * createPosOrderAction({ storeId, branchId, items, checkoutMode: 'PAID',
 *   payments: [{ method: 'ACCOUNT', amount: total }], storeCustomerId })
 *
 * // Retiro programado (pagó pero viene mañana)
 * createPosOrderAction({ storeId, branchId, items, checkoutMode: 'PAID',
 *   scheduledFor: '2026-04-01T10:00:00Z' })
 *
 * // Envío a domicilio
 * createPosOrderAction({ storeId, branchId, items, checkoutMode: 'PAID',
 *   fulfillmentType: 'DELIVERY',
 *   deliveryAddress: { street: 'Av. Corrientes 1234', city: 'Buenos Aires', country: 'AR' } })
 *
 * // Seña (reserva con anticipo)
 * createPosOrderAction({ storeId, branchId, items, checkoutMode: 'RESERVED',
 *   payments: [{ method: 'CASH', amount: 200 }] })
 *
 * // Pre-venta (stock no disponible aún, cobra ahora)
 * createPosOrderAction({ storeId, branchId, items, checkoutMode: 'PREORDER',
 *   payments: [{ method: 'CASH', amount: total }] })
 *
 * // Cotización con vencimiento
 * createPosOrderAction({ storeId, branchId, items, checkoutMode: 'QUOTE',
 *   quoteExpiresAt: '2026-04-07T23:59:59Z' })
 *
 * // Venta offline (con idempotencia)
 * createPosOrderAction({ storeId, branchId, items,
 *   clientReferenceId: crypto.randomUUID() }) // generar en el cliente antes de ir offline
 *
 * // Item sin variante (precio libre — servicio, combo, etc.)
 * createPosOrderAction({ storeId, branchId, items: [
 *   { variantId: null, productId, quantity: 1, price: 0, customUnitPrice: 750 }
 * ]})
 */
export async function createPosOrderAction(
  input: PosOrderInput
): Promise<ServerResponse<PosOrderResult>> {
  return actionWrapper<PosOrderResult>(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    await posOrderSchema.validate(input, { abortEarly: false })

    const result = await createPosOrderService(dbUser.id, input)

    try {
      void insertActivityLog({
        userId: dbUser.id,
        storeId: input.storeId,
        action: ACTIVITY_ACTIONS.ORDER_CREATED,
        entityType: ENTITY_TYPES.ORDER,
        entityId: result.orderId,
        details: 'Order created via POS',
      })
    } catch (e) {
      console.error('[createPosOrderAction] Activity log error:', e)
    }

    revalidatePath('/[locale]/new-sale', 'page')

    return formatSuccess(ORDER_SUCCESS_MESSAGES.CREATED, result)
  })
}
