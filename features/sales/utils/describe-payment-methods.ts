import type { PaymentMethodsDescription } from '@/features/sales/types/pos.types'

/**
 * Describe Payment Methods
 *
 * How the "Últimas ventas" drawer names the payments that stand on a sale
 * (point 13): one or two methods by name ("Efectivo + Tarjeta"), three or
 * more as "mixed", none as "no payment".
 */
export function describePaymentMethods(methods: string[]): PaymentMethodsDescription {
  if (methods.length === 0) return { kind: 'none' }
  if (methods.length <= 2) return { kind: 'methods', methods }
  return { kind: 'mixed', count: methods.length }
}
