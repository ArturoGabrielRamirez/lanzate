"use client";

import { useTranslations } from "next-intl";
import { startTransition, useCallback } from "react";
import { toast } from "sonner";

import { DialogContent } from "@/features/global/components/dialog/dialog";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { updateProductAction } from "@/features/products/actions";
import { EditProductDialogHeader } from "@/features/products/components/edit-form/edit-product-dialog-header";
import { ProductFormContent } from "@/features/products/components/shared/product-form-content";
import { PRODUCT_SUCCESS_MESSAGES, PRODUCT_ERROR_MESSAGES } from "@/features/products/constants";
import { useCreateProductContext } from "@/features/products/hooks";
import type { EditProductFormContentProps } from "@/features/products/types/edit-product-form.types";
import { mapFormStateToUpdateInput } from "@/features/products/utils/map-form-state-to-update-input";

/**
 * EditProductFormContent - Form content for the edit product dialog.
 *
 * Thin wrapper over ProductFormContent. Owns the submit logic (updateProductAction).
 * Consumes CreateProductContext (populated by EditToCreateBridge).
 */
export function EditProductFormContent({ productId }: EditProductFormContentProps) {
  const t = useTranslations();
  const {
    isStepValid,
    closeDialog,
    reset,
    setIsSubmitting,
    isSubmitting,
    values,
    setStep,
  } = useCreateProductContext();

  const validateAllSteps = useCallback((): boolean => {
    if (!isStepValid[1]) {
      toast.error(t("products.edit.validation.incompleteBasicInfo"));
      setStep(1);
      return false;
    }
    if (!isStepValid[3]) {
      toast.error(t("products.edit.validation.incompleteVariants"));
      setStep(3);
      return false;
    }
    return true;
  }, [isStepValid, setStep, t]);

  const handleComplete = useCallback(async () => {
    if (!validateAllSteps()) return;

    setIsSubmitting(true);

    startTransition(async () => {
      try {
        const updateInput = mapFormStateToUpdateInput(values);
        const result = await updateProductAction(productId, updateInput);

        if (result.hasError) {
          toast.error(
            translateMessageKey(
              result.message,
              t,
              t(PRODUCT_ERROR_MESSAGES.UPDATE_FAILED),
              result.messageValues
            )
          );
          return;
        }

        toast.success(t(PRODUCT_SUCCESS_MESSAGES.UPDATE));
        closeDialog();
        reset();
      } catch {
        toast.error(t(PRODUCT_ERROR_MESSAGES.UPDATE_FAILED));
      } finally {
        setIsSubmitting(false);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, productId, setIsSubmitting, closeDialog, reset, validateAllSteps]);

  return (
    <DialogContent size="xl" className="overflow-hidden">
      <ProductFormContent
        entityId={productId}
        onComplete={handleComplete}
        isSubmitting={isSubmitting}
        navigationLabels={{
          back: t("products.edit.navigation.back"),
          next: t("products.edit.navigation.next"),
          submit: t("products.edit.navigation.submit"),
          submitting: t("products.edit.navigation.updating"),
          cancel: t("products.edit.navigation.cancel"),
          exitTooltip: t("products.edit.navigation.cancel"),
        }}
        headerComponent={<EditProductDialogHeader />}
      />
    </DialogContent>
  );
}
