"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useEffect, useCallback, useState } from "react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogTrigger } from "@/features/global/components/dialog/dialog";
import { useOpenAtStep } from "@/features/global/hooks/use-open-at-step";
import { getProductForEditAction } from "@/features/products/actions/get-product-for-edit.action";
import { EditProductLoadingSkeleton } from "@/features/products/components/edit-form/edit-product-loading-skeleton";
import {
  EditProductProvider,
  EditToCreateBridge,
  useEditProductContext,
} from "@/features/products/components/edit-form/edit-product-provider";
import { CREATE_PRODUCT_TOTAL_STEPS, PRODUCT_ERROR_MESSAGES } from "@/features/products/constants";
import type { EditFormState, EditProductFormProps, ProductForEdit } from "@/features/products/types/edit-product-form.types";
import { mapProductToFormState } from "@/features/products/utils/map-product-to-form-state";
import {
  loadEditProductFormContent,
  preloadEditProductDialog,
} from "@/features/products/utils/preload-product-forms";

// Loaded on demand: the store header mounts this dialog on every store page, and the form (the same
// steps as the create form) used to ship with all of them. Opening starts the download in parallel
// with the product fetch, and the trigger preloads it on hover/focus/touch.
const EditProductFormContent = dynamic(
  () => loadEditProductFormContent().then((m) => m.EditProductFormContent),
  { ssr: false, loading: () => <EditProductLoadingSkeleton /> }
);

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
  openAddVariant,
  open,
  onOpenChange,
  onCloseAutoFocus,
}: EditProductFormProps) {
  const t = useTranslations();
  const [internalState, setState] = useState<EditFormState>({
    isOpen: false,
    isLoading: false,
    initialValues: undefined,
  });
  // Controlled mode: `open` decides if the dialog shows; the fetch state stays internal
  const isControlled = open !== undefined;
  const state: EditFormState = isControlled
    ? { ...internalState, isOpen: open, isLoading: open && !internalState.initialValues }
    : internalState;

  // Controlled: when the parent closes the dialog, drop the loaded values so it reopens fresh
  useEffect(() => {
    if (isControlled && !open) {
      setState({ isOpen: false, isLoading: false, initialValues: undefined });
    }
  }, [isControlled, open]);

  // Opening in controlled mode starts the download of the form like the trigger does
  useEffect(() => {
    if (isControlled && open) preloadEditProductDialog();
  }, [isControlled, open]);

  // Synchronous — DialogTrigger handles the event, fetch runs in useEffect
  const handleOpen = useCallback(() => {
    if (isControlled) {
      onOpenChange?.(true);
      return;
    }
    if (state.isOpen || state.isLoading) return;
    preloadEditProductDialog();
    setState({ isOpen: true, isLoading: true, initialValues: undefined });
  }, [state.isOpen, state.isLoading, isControlled, onOpenChange]);

  const handleClose = useCallback(() => {
    onOpenChange?.(false);
    setState({ isOpen: false, isLoading: false, initialValues: undefined });
  }, [onOpenChange]);

  // Fetch product data once the dialog is open
  useEffect(() => {
    if (!state.isOpen || !state.isLoading) return;

    let cancelled = false;

    getProductForEditAction(productId, storeId)
      .then((result) => {
        if (cancelled) return;
        if (result.hasError || !result.payload) {
          toast.error(t(PRODUCT_ERROR_MESSAGES.NOT_FOUND));
          onOpenChange?.(false);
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
        onOpenChange?.(false);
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
        <DialogTrigger
          asChild
          onClick={handleOpen}
          onPointerEnter={preloadEditProductDialog}
          onFocus={preloadEditProductDialog}
          onTouchStart={preloadEditProductDialog}
        >
          {trigger}
        </DialogTrigger>
      )}

      {/*
        * One DialogContent for the skeleton and the form: each one used to bring its own, so when the
        * data arrived the first was unmounted and the second mounted, playing the opening animation
        * again (it looked like the dialog closed and opened). Only what is inside changes now.
        */}
      {(state.isLoading || state.initialValues) && (
        <DialogContent size="xl" scroll="own" className="[--dialog-gutter:2.25rem] max-lg:[--dialog-gutter:0.75rem]" onCloseAutoFocus={onCloseAutoFocus}>
          {state.isLoading ? (
            <EditProductLoadingSkeleton section={section} />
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
                  openAddVariant={openAddVariant}
                />
              </EditToCreateBridge>
            </EditProductProvider>
          ) : null}
        </DialogContent>
      )}
    </Dialog>
  );
}

/**
 * Opens the provider dialog on mount and syncs its close back to the outer state.
 * If `initialStep` is provided and valid (1-4), navigates directly to that step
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
