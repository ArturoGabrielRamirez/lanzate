'use client'

import { PosPageContent } from '@/features/sales/components/pos-page-content'
import { SelectedBranchProvider } from '@/features/sales/context/selected-branch-context'
import { SelectedStoreProvider } from '@/features/sales/context/selected-store-context'

export function PosPage() {
  return (
    <SelectedStoreProvider>
      <SelectedBranchProvider>
        <PosPageContent />
      </SelectedBranchProvider>
    </SelectedStoreProvider>
  )
}
