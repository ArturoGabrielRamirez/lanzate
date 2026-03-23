"use client";


import { createMultiStepFormProvider } from "@/features/global/multi-step-form/factories";
import { CreateProductContext } from "@/features/products/components/create-form/create-product-provider";
import {
  CREATE_PRODUCT_TOTAL_STEPS,
  CREATE_PRODUCT_INITIAL_VALUES,
} from "@/features/products/constants";
import type { CreateProductFormState } from "@/features/products/types";

import type { ReactNode } from "react";

/**
 * Edit product form provider — separate factory instance from CreateProduct.
 *
 * Uses the same factory and form state shape, but with displayName "EditProduct"
 * so DevTools show them distinctly.
 *
 * Accepts an `initialValues` prop (runtime override) to pre-populate the form
 * with an existing product's data (via mapProductToFormState).
 */
const { Provider, useContext, Context: EditProductContext } =
  createMultiStepFormProvider<CreateProductFormState>({
    initialValues: CREATE_PRODUCT_INITIAL_VALUES,
    totalSteps: CREATE_PRODUCT_TOTAL_STEPS,
    displayName: "EditProduct",
  });

export {
  Provider as EditProductProvider,
  useContext as useEditProductContext,
  EditProductContext,
};

/**
 * EditToCreateBridge
 *
 * Re-publishes the EditProduct context value under CreateProductContext so that
 * all step components (which call useCreateProductContext) work unchanged in
 * the edit flow without any modifications.
 */
export function EditToCreateBridge({ children }: { children: ReactNode }) {
  const editCtx = useContext();
  return (
    <CreateProductContext.Provider value={editCtx}>
      {children}
    </CreateProductContext.Provider>
  );
}
