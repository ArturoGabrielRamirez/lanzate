'use client'

import { PosCheckoutProvider } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { PosPageContentBody } from '@/features/sales/components/pos-page-content'
import { PosPaymentMethodsProvider } from '@/features/sales/context/pos-payment-methods-context'
import { PosStartupProvider } from '@/features/sales/context/pos-startup-context'
import { SelectedBranchProvider } from '@/features/sales/context/selected-branch-context'
import { SelectedStoreProvider } from '@/features/sales/context/selected-store-context'

export function PosPage() {
  return (
    <SelectedStoreProvider>
      <SelectedBranchProvider>
        <PosStartupProvider>
          <PosPaymentMethodsProvider>
            <PosCheckoutProvider>
              <PosPageContentBody />
            </PosCheckoutProvider>
          </PosPaymentMethodsProvider>
        </PosStartupProvider>
      </SelectedBranchProvider>
    </SelectedStoreProvider>
  )
}
