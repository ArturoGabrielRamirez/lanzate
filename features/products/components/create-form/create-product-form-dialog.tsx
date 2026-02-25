"use client";

import { useState } from "react";

import {
  Dialog,
  DialogTrigger,
} from "@/features/global/components/dialog/dialog";
import { useCreateProductContext } from "@/features/products/components";
import { CreateProductFormContent } from "@/features/products/components/create-form/create-product-form-content";
import { CreateProductMethodSelectionContent } from "@/features/products/components/create-form/create-product-method-selection-content";
import type { CreateProductFormDialogProps } from "@/features/products/types";

/**
 * CreateProductFormDialog - Dialog wrapper for the product creation form
 *
 * Handles dialog open/close state via context.
 * Phase 1: Method selection (scan, AI, manual).
 * Phase 2: Multi-step form (only reachable via "Ingresar manualmente").
 * Can use a custom trigger or the default button.
 */
export function CreateProductFormDialog({
  trigger,
  storeId,
}: CreateProductFormDialogProps) {
  const { isOpen, openDialog, closeDialog } = useCreateProductContext();
  const [isMethodPhase, setIsMethodPhase] = useState(true);

  const handleOpenChange = (open: boolean) => {
    if (open) {
      openDialog();
    } else {
      closeDialog();
      setIsMethodPhase(true);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange} responsive="drawer-mobile">
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      {isMethodPhase ? (
        <CreateProductMethodSelectionContent
          onContinue={() => setIsMethodPhase(false)}
          onCancel={() => {
            closeDialog();
            setIsMethodPhase(true);
          }}
        />
      ) : (
        <CreateProductFormContent storeId={storeId} />
      )}
    </Dialog>
  );
}
