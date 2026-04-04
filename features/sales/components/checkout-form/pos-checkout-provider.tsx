"use client"

import { createMultiStepFormProvider } from "@/features/global/multi-step-form/factories"
import { CHECKOUT_TOTAL_STEPS, CHECKOUT_INITIAL_VALUES } from "@/features/sales/constants/checkout-form"
import type { PosCheckoutFormState } from "@/features/sales/types/checkout-form.types"

const { Provider, useContext } = createMultiStepFormProvider<PosCheckoutFormState>({
  initialValues: CHECKOUT_INITIAL_VALUES,
  totalSteps: CHECKOUT_TOTAL_STEPS,
  displayName: "PosCheckout",
})

export {
  Provider as PosCheckoutProvider,
  useContext as usePosCheckoutContext,
}
