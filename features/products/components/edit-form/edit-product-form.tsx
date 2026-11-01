"use client";

import { useTranslations } from "next-intl";
import { useEffect, useCallback, useState } from "react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/features/global/components/dialog/dialog";
import { useOpenAtStep } from "@/features/global/hooks/use-open-at-step";
import { getProductForEditAction } from "@/features/products/actions/get-product-for-edit.action";
import { EditProductFormContent } from "@/features/products/components/edit-form/edit-product-form-content";
import {
  EditProductProvider,
  EditToCreateBridge,
  useEditProductContext,
} from "@/features/products/components/edit-form/edit-product-provider";
import { CREATE_PRODUCT_TOTAL_STEPS, PRODUCT_ERROR_MESSAGES } from "@/features/products/constants";
import type { EditFormState, EditProductFormProps, ProductForEdit } from "@/features/products/types/edit-product-form.types";
import { mapProductToFormState } from "@/features/products/utils/map-product-to-form-state";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

/**
 * EditProductForm
 *
 * Entry point for editing a product. Opens the dialog immediately on click via
 * DialogTrigger (proper Radix/Vaul integration), shows a loading skeleton while
 * fetching, then populates the form once data is ready.
 *
 * Accepts optional `subdomain` and `canManageStock` props to enable the inline
 * batch creation section at the bottom of the form when `tracksExpiry = true`.
 *
 * @example
 * <EditProductForm
 *   productId="prod-123"
 *   storeId="store-456"
 *   subdomain="my-store"
 *   canManageStock={true}
 *   trigger={<Button>Edit</Button>}
 *   initialStep={3}
 * />
 */
export function EditProductForm({
  productId,
  storeId,
  subdomain,
  canManageStock = false,
  trigger,
  initialStep,
  section,
}: EditProductFormProps) {
  const t = useTranslations();
  const [state, setState] = useState<EditFormState>({
    isOpen: false,
    isLoading: false,
    initialValues: undefined,
  });

  // Synchronous — DialogTrigger handles the event, fetch runs in useEffect
  const handleOpen = useCallback(() => {
    if (state.isOpen || state.isLoading) return;
    setState({ isOpen: true, isLoading: true, initialValues: undefined });
  }, [state.isOpen, state.isLoading]);

  const handleClose = useCallback(() => {
    setState({ isOpen: false, isLoading: false, initialValues: undefined });
  }, []);

  // Fetch product data once the dialog is open
  useEffect(() => {
    if (!state.isOpen || !state.isLoading) return;

    let cancelled = false;

    getProductForEditAction(productId, storeId)
      .then((result) => {
        if (cancelled) return;
        if (result.hasError || !result.payload) {
          toast.error(t(PRODUCT_ERROR_MESSAGES.NOT_FOUND));
          setState({ isOpen: false, isLoading: false, initialValues: undefined });
          return;
        }
        setState({
          isOpen: true,
          isLoading: false,
          initialValues: mapProductToFormState(result.payload as ProductForEdit),
          activeBatchQuantitySum: (result.payload as ProductForEdit).activeBatchQuantitySum,
          existingStock: (result.payload as ProductForEdit).variants.map((variant) => ({
            variantId: variant.id,
            inventory: variant.inventory ?? [],
          })),
        });
      })
      .catch(() => {
        if (cancelled) return;
        toast.error(t(PRODUCT_ERROR_MESSAGES.UPDATE_FAILED));
        setState({ isOpen: false, isLoading: false, initialValues: undefined });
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
        <EditProductLoadingContent />
      ) : state.initialValues ? (
        <EditProductProvider initialValues={state.initialValues}>
          <EditFormSync onClose={handleClose} initialStep={section ?? initialStep} />
          <EditToCreateBridge>
            <EditProductFormContent
              productId={productId}
              storeId={storeId}
              subdomain={subdomain}
              canManageStock={canManageStock}
              activeBatchQuantitySum={state.activeBatchQuantitySum}
              existingStock={state.existingStock}
              sectionStep={section}
            />
          </EditToCreateBridge>
        </EditProductProvider>
      ) : null}
    </Dialog>
  );
}

/**
 * Opens the provider dialog on mount and syncs its close back to the outer state.
 * If `initialStep` is provided and valid (1-5), navigates directly to that step
 * after the dialog opens. See useOpenAtStep for the shared mechanism.
 */
function EditFormSync({ onClose, initialStep }: { onClose: () => void; initialStep?: number }) {
  const { isOpen, openDialog, setStep } = useEditProductContext();

  useOpenAtStep({
    isOpen,
    openDialog,
    setStep,
    initialStep,
    totalSteps: CREATE_PRODUCT_TOTAL_STEPS,
    onClose,
  });

  return null;
}

/**
 * Skeleton shown immediately while product data is being fetched.
 * Mimics the structure of the edit form dialog.
 */
function EditProductLoadingContent() {
  const t = useTranslations();
  return (
    <DialogContent size="xl" className="overflow-hidden">
      <DialogTitle className="sr-only">{t("products.edit.dialogHeader.1.title")}</DialogTitle>
      {/* Header */}
      <div className="flex flex-col items-center gap-2 px-3 pt-6 pb-2 sm:items-start">
        <div className="flex items-center gap-3">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
        <Skeleton className="h-4 w-64" />
      </div>

      {/* Step indicator */}
      <div className="flex items-center justify-center gap-2 py-2 px-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-2.5 w-2.5 rounded-full" />
        ))}
      </div>

      {/* Form fields */}
      <div className="flex-1 px-3 space-y-5 py-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-24 w-full" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between px-3 pb-6 pt-2">
        <Skeleton className="h-9 w-20" />
        <Skeleton className="h-9 w-24" />
      </div>
    </DialogContent>
  );
}
