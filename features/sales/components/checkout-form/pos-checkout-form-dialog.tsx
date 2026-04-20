"use client"

import { useCallback } from 'react'

import { Dialog } from '@/features/global/components/dialog/dialog'
import { PosCheckoutFormContent } from '@/features/sales/components/checkout-form/pos-checkout-form-content'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import type { PosCheckoutFormDialogProps } from '@/features/sales/types/checkout-form.types'

export function PosCheckoutFormDialog({
  cartItems,
  storeId,
  branchId,
  taxRate,
  onSuccess,
}: PosCheckoutFormDialogProps) {
  const { isOpen, openDialog, closeDialog, reset } = usePosCheckoutContext()

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        openDialog()
      } else {
        closeDialog()
        reset()
      }
    },
    [openDialog, closeDialog, reset]
  )

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange} responsive="drawer-mobile">
      {isOpen && (
        <PosCheckoutFormContent
          cartItems={cartItems}
          storeId={storeId}
          branchId={branchId}
          taxRate={taxRate}
          onSuccess={onSuccess}
        />
      )}
    </Dialog>
  )
}
