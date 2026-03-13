'use client'

import { PosPageContent } from '@/features/sales/components/pos-page-content'
import { SelectedStoreProvider } from '@/features/sales/context/selected-store-context'

export function PosPage() {
  return (
    <SelectedStoreProvider>
      <PosPageContent />
    </SelectedStoreProvider>
  )
}
