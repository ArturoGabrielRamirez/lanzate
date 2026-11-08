import type {
  AllocatePaymentSurchargesInput,
  AllocatedPaymentSurcharges,
  BranchMethodSurchargeSource,
  SurchargeConfig,
  SurchargeConfigByMethod,
} from '@/features/sales/types/order-totals.types'
import { paymentMethodKey } from '@/features/sales/utils/payment-method-key'

/**
 * Payment Surcharge
 *
 * The single rule for payment-method surcharges (point 14), shared by the POS
 * screen, the POS server, the storefront and later payments. Each method
 * surcharges what it covers (decision 1); the surcharge itself pays no tax
 * (decision 2). Works in integer cents.
 *
 * - surchargeForBase: what a method adds to cover `base` (e.g. $1.000 card 10% → $100).
 * - netOfAmount: of an amount charged with a method, the part that covers the
 *   sale (e.g. $1.100 card 10% → $1.000). The rest is surcharge. Agrees with
 *   surchargeForBase: netOfAmount(b + surchargeForBase(b)) === b.
 */

const toCents = (amount: number) => Math.round(amount * 100 + (amount >= 0 ? 1e-6 : -1e-6))
const fromCents = (cents: number) => cents / 100

function surchargeCents(baseCents: number, config: SurchargeConfig | null | undefined): number {
  if (!config || config.value <= 0 || baseCents <= 0) return 0
  return config.type === 'FIXED' ? toCents(config.value) : Math.round((baseCents * config.value) / 100)
}

function netCents(amountCents: number, config: SurchargeConfig | null | undefined): number {
  if (!config || config.value <= 0 || amountCents <= 0) return Math.max(0, amountCents)
  if (config.type === 'FIXED') return Math.max(0, amountCents - toCents(config.value))

  // Largest base whose base + surcharge still fits in the amount
  let base = Math.floor((amountCents * 100) / (100 + config.value))
  while (base + 1 + surchargeCents(base + 1, config) <= amountCents) base++
  while (base > 0 && base + surchargeCents(base, config) > amountCents) base--
  return base
}

export function surchargeForBase(base: number, config: SurchargeConfig | null | undefined): number {
  return fromCents(surchargeCents(toCents(base), config))
}

export function netOfAmount(amount: number, config: SurchargeConfig | null | undefined): number {
  return fromCents(netCents(toCents(amount), config))
}

/**
 * Surcharge of each method from the branch configuration: the enabled methods
 * with a surcharge, keyed by paymentMethodKey — a custom "Otro" method by its
 * customKey, so each one surcharges its own (sales-bajo-custom-method-surcharge.md).
 */
export function buildSurchargeConfigs(methods: BranchMethodSurchargeSource[]): SurchargeConfigByMethod {
  const configs: SurchargeConfigByMethod = {}
  for (const m of methods) {
    const value = Number(m.surchargeValue)
    if (!m.isEnabled || !(value > 0)) continue
    configs[paymentMethodKey(m)] = { type: m.surchargeType, value }
  }
  return configs
}

/**
 * What each payment row surcharges and covers — what the POS screen shows
 * while the cashier fills the rows. No cash change logic here: the server
 * (validatePosPayments) decides what a cash overpayment captures.
 */
export function allocatePaymentSurcharges({ base, payments, surcharges }: AllocatePaymentSurchargesInput): AllocatedPaymentSurcharges {
  let surchargeTotal = 0
  let covered = 0
  const rows = payments.map((p) => {
    const amount = toCents(p.amount)
    const net = netCents(amount, surcharges[paymentMethodKey(p)])
    surchargeTotal += amount - net
    covered += net
    return { surcharge: fromCents(amount - net), net: fromCents(net) }
  })

  const baseCents = toCents(base)
  return {
    rows,
    surchargeTotal: fromCents(surchargeTotal),
    coveredBase: fromCents(covered),
    remainingBase: fromCents(Math.max(0, baseCents - covered)),
  }
}

export { surchargeCents, netCents }
