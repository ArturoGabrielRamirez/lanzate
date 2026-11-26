import type { OrderPaymentStatus } from '@prisma/client'

export interface CreateWithdrawalRequestServiceInput {
  subdomain: string
  customerName: string
  customerEmail: string
  /** An order id or a sale number ("#123"), as the buyer typed it. */
  orderReference?: string | null
  comment?: string | null
  clientIpHash?: string | null
}

export interface CreateWithdrawalRequestResult {
  requestId: string
  code: string
  isLate: boolean
  /** True when the buyer already had an open request for that order and got its code back. */
  replayed: boolean
  /** An order of the store is linked AND it was placed with the same email: only these notify the store. */
  verified: boolean
  /** Sale number of the linked order, as shown to the store. */
  orderNumber: number | null
  storeId: string
  storeName: string
  storeSubdomain: string
  customerName: string
  customerEmail: string
}

export interface WithdrawalOrderMatch {
  id: string
  saleNumber: number
  /** The email the order was placed with: a request is verified when it matches the buyer's. */
  customerEmail: string | null
  /** An order still UNPAID has nothing to give back: it is never linked by email and never alerts the store. */
  paymentStatus: OrderPaymentStatus
  /** Contract date, or the completion date when the order has one (the delivery is not recorded). */
  referenceDate: Date
}

export interface WithdrawalRequestFormValues {
  customerName: string
  customerEmail: string
  orderReference?: string
  comment?: string
}

export interface WithdrawalRequestFormProps {
  subdomain: string
  storeName: string
  /** Order id from `?order=`, to prefill the form. */
  initialOrderReference?: string
}

export interface WithdrawalRequestConfirmationProps {
  code: string
  storeName: string
  customerEmail: string
  emailSent: boolean
  subdomain: string
}

export interface CreateWithdrawalRequestDataInput {
  code: string
  storeId: string
  orderId: string | null
  customerName: string
  customerEmail: string
  orderReference: string | null
  comment: string | null
  isLate: boolean
  clientIpHash: string | null
}

/** What the public action returns to the form: the code and where the mail went. */
export interface CreateWithdrawalRequestActionResult {
  code: string
  isLate: boolean
  emailSent: boolean
  storeName: string
  customerEmail: string
}
