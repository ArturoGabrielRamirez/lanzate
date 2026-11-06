/**
 * Receipt Types
 *
 * Inputs/outputs of buildReceiptLines and getLineCampaigns — how an already
 * saved order is shown so that its numbers add up (ticket, buyer tracking).
 */

/** Campaign applied to one order line, saved in the CREATED event at sale time. */
export interface LineCampaignSnapshot {
  saleEventId: string
  name: string
}

/**
 * CREATED event metadata.lineCampaigns: orderItemId → the campaigns applied, in
 * order (two or more when combinable campaigns were chained, D1). Orders created
 * before D1 hold a single snapshot object instead of a list.
 */
export type LineCampaigns = Record<string, LineCampaignSnapshot[] | LineCampaignSnapshot>

export interface ReceiptOrderInput {
  items: Array<{ id: string; quantity: number; unitPrice: number; lineDiscount: number; lineTotal: number }>
  subtotal: number
  discountTotal: number
  taxTotal: number
  shippingTotal: number
  /** Payment-method surcharges (point 14); 0 on orders without any. */
  surchargeTotal?: number
  total: number
}

export interface ReceiptLine {
  id: string
  quantity: number
  /** List price per unit. */
  unitPrice: number
  /** unitPrice × quantity — what the line shows. */
  lineGross: number
  /** Discount shown below the line (0 = none). */
  lineDiscount: number
  /** What the line actually costs (stored lineTotal). */
  lineNet: number
  /** Campaign name saved at sale time, or null (no campaign / legacy order). */
  campaignName: string | null
}

export interface ReceiptLines {
  lines: ReceiptLine[]
  /** Lines add up to the subtotal and subtotal − discount + tax + shipping = total. */
  isConsistent: boolean
}
