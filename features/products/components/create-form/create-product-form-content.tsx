"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { startTransition, useCallback, useMemo } from "react";
import { toast } from "sonner";

import { DialogContent } from "@/features/global/components/dialog/dialog";
import { useMultiStepFormKeyboard } from "@/features/global/hooks/use-multi-step-form-keyboard";
import { getNextVisibleStep } from "@/features/global/utils/step-navigation";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { createProductAction } from "@/features/products/actions";
import { createBatchAction } from "@/features/product-expiry/actions/create-batch.action";
import { CreateProductDialogHeader } from "@/features/products/components/create-form/create-product-dialog-header";
import { ProductFormContent } from "@/features/products/components/shared/product-form-content";
import { PRODUCT_SUCCESS_MESSAGES, PRODUCT_ERROR_MESSAGES } from "@/features/products/constants";
import { useCreateProductContext } from "@/features/products/hooks";
import type { CreateProductFormContentProps } from "@/features/products/types";
import { mapFormStateToActionInput } from "@/features/products/utils";

/**
 * CreateProductFormContent - Form content for the create product dialog.
 *
 * Thin wrapper over ProductFormContent. Owns the submit logic (createProductAction).
 */
export function CreateProductFormContent({ storeId, onGoBack, onCancel }: CreateProductFormContentProps) {
  const t = useTranslations();
  const params = useParams();
  const subdomain = params.subdomain as string;
  const {
    step,
    isStepValid,
    closeDialog,
    reset,
    setIsSubmitting,
    isSubmitting,
    values,
    setStep,
    totalSteps,
  } = useCreateProductContext();

  // TypeSpecificStep (step 4) is skipped when the product has variants —
  // keep the keyboard shortcuts in sync with the same skip the Next/Back buttons use.
  const hasVariants = values.variants.hasVariants;
  const hiddenSteps = useMemo(() => (hasVariants ? [4] : []), [hasVariants]);

  const handleKeyboardNext = useCallback(() => {
    const next = getNextVisibleStep(step, 1, totalSteps, hiddenSteps);
    if (next <= totalSteps) setStep(next);
  }, [step, totalSteps, hiddenSteps, setStep]);

  const handleKeyboardBack = useCallback(() => {
    const prev = getNextVisibleStep(step, -1, totalSteps, hiddenSteps);
    if (prev >= 1) setStep(prev);
    else closeDialog();
  }, [step, totalSteps, hiddenSteps, setStep, closeDialog]);

  const validateAllSteps = useCallback((): boolean => {
    if (!isStepValid[1]) {
      toast.error(t("products.create.validation.incompleteBasicInfo"));
      setStep(1);
      return false;
    }
    if (!isStepValid[3]) {
      toast.error(t("products.create.validation.incompleteVariants"));
      setStep(3);
      return false;
    }
    return true;
  }, [isStepValid, setStep, t]);

  const handleComplete = useCallback(async () => {
    if (!validateAllSteps()) return;
    if (!storeId) {
      toast.error(t("products.create.validation.storeNotFound"));
      return;
    }

    setIsSubmitting(true);

    startTransition(async () => {
      try {
        const actionInput = mapFormStateToActionInput(values, storeId);
        const result = await createProductAction(actionInput);

        if (result.hasError) {
          toast.error(
            translateMessageKey(
              result.message,
              t,
              t(PRODUCT_ERROR_MESSAGES.CREATE_FAILED),
              result.messageValues
            )
          );
          return;
        }

        // C2: create initial batch if tracksExpiry and batch data is provided
        const { initialBatch } = values.configurations;
        const productId = result.payload?.id;
        if (
          values.configurations.tracksExpiry &&
          productId &&
          subdomain &&
          initialBatch?.quantity &&
          initialBatch.quantity > 0 &&
          initialBatch.expiryDate &&
          initialBatch.branchId
        ) {
          const batchResult = await createBatchAction(subdomain, {
            productId,
            variantId: null,
            branchId: initialBatch.branchId,
            quantity: initialBatch.quantity,
            expiryDate: new Date(initialBatch.expiryDate),
            receivedAt: new Date(),
            batchCode: initialBatch.batchCode ?? null,
          });
          if (batchResult.hasError) {
            toast.warning(t("products.create.initialBatchWarning"));
          }
        }

        toast.success(t(PRODUCT_SUCCESS_MESSAGES.CREATE));
        closeDialog();
        reset();
      } catch {
        toast.error(t(PRODUCT_ERROR_MESSAGES.CREATE_FAILED));
      } finally {
        setIsSubmitting(false);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, storeId, setIsSubmitting, closeDialog, reset, validateAllSteps]);

  useMultiStepFormKeyboard({
    step,
    totalSteps,
    isStepValid,
    onNext: handleKeyboardNext,
    onBack: handleKeyboardBack,
    onClose: closeDialog,
    onSubmit: handleComplete,
    disabled: isSubmitting,
  });

  return (
    <DialogContent size="xl" className="overflow-hidden">
      <ProductFormContent
        entityId={storeId}
        onExitFlow={onGoBack}
        onCancelFlow={onGoBack}
        onDestructiveCancel={onCancel}
        onComplete={handleComplete}
        isSubmitting={isSubmitting}
        navigationLabels={{
          back: t("products.create.navigation.back"),
          next: t("products.create.navigation.next"),
          submit: t("products.create.navigation.submit"),
          submitting: t("products.create.navigation.creating"),
          cancel: t("products.create.navigation.cancel"),
          exitTooltip: t("products.create.navigation.cancel"),
          destructiveCancel: t("products.create.navigation.cancelFlow"),
        }}
        headerComponent={<CreateProductDialogHeader />}
      />
    </DialogContent>
  );
}
