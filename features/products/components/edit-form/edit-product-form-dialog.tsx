"use client";

import { useCallback } from "react";

import { Dialog, DialogContent, DialogTrigger } from "@/features/global/components/dialog/dialog";
import { EditProductFormContent } from "@/features/products/components/edit-form/edit-product-form-content";
import { useEditProductContext } from "@/features/products/components/edit-form/edit-product-provider";
import type { EditProductFormDialogProps } from "@/features/products/types/edit-product-form.types";

/**
 * EditProductFormDialog
 *
 * Simple dialog shell that goes directly to the 5-step form.
 * No method selection — edit always goes straight to the form.
 */
export function EditProductFormDialog({ trigger, productId, storeId }: EditProductFormDialogProps) {
  const { isOpen, openDialog, closeDialog } = useEditProductContext();

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (open) openDialog();
      else closeDialog();
    },
    [openDialog, closeDialog]
  );

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      {isOpen && (
        <DialogContent size="xl" className="flex max-h-[90vh] flex-col overflow-hidden [--dialog-gutter:2.25rem]">
          <EditProductFormContent productId={productId} storeId={storeId} />
        </DialogContent>
      )}
    </Dialog>
  );
}
