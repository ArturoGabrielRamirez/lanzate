"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/features/global/components/dialog/dialog";
import { getVariantForEditAction } from "@/features/products/actions/get-variant-for-edit.action";
import { EditVariantForm } from "@/features/products/components/variant-form/edit-variant-form";
import { PRODUCT_ERROR_MESSAGES } from "@/features/products/constants";
import type {
  EditVariantDialogProps,
  EditVariantDialogState,
  VariantForEdit,
} from "@/features/products/types/edit-variant-form.types";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

/**
 * EditVariantDialog
 *
 * Dialog for editing a single product variant. Opens on trigger click,
 * fetches variant data, then renders a flat form for pricing, SKU,
 * barcode, and per-branch inventory. Uses the same responsive dialog
 * pattern as the edit product form.
 */
export function EditVariantDialog({
  variantId,
  storeId,
  trigger,
  onSuccess,
  open,
  onOpenChange,
}: EditVariantDialogProps) {
  const t = useTranslations();
  const [state, setState] = useState<EditVariantDialogState>({
    isOpen: false,
    isLoading: false,
  });

  const handleOpen = useCallback(() => {
    if (state.isOpen || state.isLoading) return;
    setState({ isOpen: true, isLoading: true });
  }, [state.isOpen, state.isLoading]);

  const handleClose = useCallback(() => {
    setState({ isOpen: false, isLoading: false, variant: undefined });
    onOpenChange?.(false);
  }, [onOpenChange]);

  // Controlled mode (a row action opens it): follow `open` instead of waiting for a trigger click
  useEffect(() => {
    if (open) setState((current) => (current.isOpen || current.isLoading ? current : { isOpen: true, isLoading: true }));
  }, [open]);

  const handleSuccess = useCallback(() => {
    handleClose();
    onSuccess?.();
  }, [handleClose, onSuccess]);

  useEffect(() => {
    if (!state.isOpen || !state.isLoading) return;

    let cancelled = false;

    getVariantForEditAction(variantId, storeId)
      .then((result) => {
        if (cancelled) return;
        if (result.hasError || !result.payload) {
          toast.error(t(PRODUCT_ERROR_MESSAGES.NOT_FOUND));
          setState({ isOpen: false, isLoading: false });
          return;
        }
        setState({ isOpen: true, isLoading: false, variant: result.payload as VariantForEdit });
      })
      .catch(() => {
        if (cancelled) return;
        toast.error(t(PRODUCT_ERROR_MESSAGES.GENERIC_ERROR));
        setState({ isOpen: false, isLoading: false });
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isOpen]);

  return (
    <Dialog
      open={state.isOpen}
      onOpenChange={(open) => { if (!open) handleClose(); }}
      responsive="drawer-mobile"
    >
      {trigger && (
        <DialogTrigger asChild onClick={handleOpen}>
          {trigger}
        </DialogTrigger>
      )}

      {state.isLoading ? (
        <EditVariantLoadingContent />
      ) : state.variant ? (
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>
              {t("products.editVariant.dialogTitle")}
            </DialogTitle>
            <DialogDescription>{t("products.editVariant.dialogDescription")}</DialogDescription>
          </DialogHeader>
          <div className="px-1 pb-2">
            <EditVariantForm
              variant={state.variant}
              storeId={storeId}
              onSuccess={handleSuccess}
              onCancel={handleClose}
            />
          </div>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function EditVariantLoadingContent() {
  const t = useTranslations();
  return (
    <DialogContent size="md">
      <DialogTitle className="sr-only">
        {t("products.editVariant.dialogTitle")}
      </DialogTitle>
      <div className="px-1 pb-2 space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-6 w-28 rounded-full" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-9 w-full" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-9 w-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9 w-full" />
          </div>
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-9 w-full" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-9 w-full" />
        </div>
      </div>
    </DialogContent>
  );
}
