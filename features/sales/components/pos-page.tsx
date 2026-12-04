'use client'

import { PosCheckoutProvider } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { PosPageContentBody } from '@/features/sales/components/pos-page-content'
import { PosStartupProvider } from '@/features/sales/context/pos-startup-context'
import { SelectedBranchProvider } from '@/features/sales/context/selected-branch-context'
import { SelectedStoreProvider } from '@/features/sales/context/selected-store-context'

export function PosPage() {
  return (
    <SelectedStoreProvider>
      <SelectedBranchProvider>
        <PosStartupProvider>
          <PosCheckoutProvider>
            <PosPageContentBody />
          </PosCheckoutProvider>
        </PosStartupProvider>
      </SelectedBranchProvider>
    </SelectedStoreProvider>
  )
}
