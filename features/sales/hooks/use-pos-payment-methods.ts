'use client'

import { useContext } from 'react'

import { PosPaymentMethodsContext } from '@/features/sales/context/pos-payment-methods-context'
import type { PosPaymentMethodsContextValue } from '@/features/sales/types/pos-payment-methods.types'

/** The checkout's payment methods of the till's branch; inside `PosPaymentMethodsProvider`. */
export function usePosPaymentMethods(): PosPaymentMethodsContextValue {
  const ctx = useContext(PosPaymentMethodsContext)
  if (!ctx) {
    throw new Error('usePosPaymentMethods must be used within PosPaymentMethodsProvider')
  }
  return ctx
}
