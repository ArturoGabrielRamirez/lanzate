"use client"

import { useCallback, useState } from 'react'

import { Dialog } from '@/features/global/components/dialog/dialog'
import { PosCheckoutFormContent } from '@/features/sales/components/checkout-form/pos-checkout-form-content'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { CheckoutSuccessOverlay } from '@/features/sales/components/checkout-success-overlay'
import type { PosCheckoutFormDialogProps } from '@/features/sales/types/checkout-form.types'
import type { PosOrderResult } from '@/features/sales/types/order-creation.types'

export function PosCheckoutFormDialog({
  cartItems,
  storeId,
  branchId,
  taxRate,
  onSuccess,
  onClearCart,
}: PosCheckoutFormDialogProps) {
  const { isOpen, openDialog, closeDialog, reset } = usePosCheckoutContext()
  const [successData, setSuccessData] = useState<PosOrderResult | null>(null)

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        openDialog()
      } else {
        closeDialog()
        // Do NOT reset here — preserve form state for accidental closes.
        // reset() is called only after a successful order in PosCheckoutFormContent.
      }
    },
    [openDialog, closeDialog]
  )

  const handleSuccess = useCallback(
    (result?: PosOrderResult) => {
      if (result) setSuccessData(result)
      onSuccess(result)
    },
    [onSuccess]
  )

  return (
    <>
      <Dialog open={isOpen} onOpenChange={handleOpenChange} responsive="drawer-mobile">
        {isOpen && (
          <PosCheckoutFormContent
            cartItems={cartItems}
            storeId={storeId}
            branchId={branchId}
            taxRate={taxRate}
            onSuccess={handleSuccess}
            onClearCart={onClearCart}
          />
        )}
      </Dialog>

      {successData && (
        <CheckoutSuccessOverlay
          result={successData}
          onClose={() => setSuccessData(null)}
        />
      )}
    </>
  )
}
