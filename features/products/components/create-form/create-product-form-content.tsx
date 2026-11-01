"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { startTransition, useCallback } from "react";
import { toast } from "sonner";

import { DialogContent } from "@/features/global/components/dialog/dialog";
import { useMultiStepFormKeyboard } from "@/features/global/hooks/use-multi-step-form-keyboard";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { createBatchAction } from "@/features/product-expiry/actions/create-batch.action";
import { createProductAction } from "@/features/products/actions";
import { CreateProductDialogHeader } from "@/features/products/components/create-form/create-product-dialog-header";
import { ProductFormContent } from "@/features/products/components/shared/product-form-content";
import { PRODUCT_SUCCESS_MESSAGES, PRODUCT_ERROR_MESSAGES } from "@/features/products/constants";
import { useCreateProductContext } from "@/features/products/hooks";
import type { CreateProductFormContentProps } from "@/features/products/types";
import { combinationKey, mapFormStateToActionInput } from "@/features/products/utils";

/**
 * CreateProductFormContent - Form content for the create product dialog.
 *
 * Thin wrapper over ProductFormContent. Owns the submit logic (createProductAction).
 */
export function CreateProductFormContent({ storeId, onGoBack, onCancel, onCreated }: CreateProductFormContentProps) {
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

  const handleKeyboardNext = useCallback(() => {
    const next = step + 1;
    if (next <= totalSteps) setStep(next);
  }, [step, totalSteps, setStep]);

  const handleKeyboardBack = useCallback(() => {
    const prev = step - 1;
    if (prev >= 1) setStep(prev);
    else closeDialog();
  }, [step, setStep, closeDialog]);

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

        // Per-variant initial lotes (hasVariants mode). Matched back to their
        // DB row via attributeValueIds — sku may be empty/non-unique, so it
        // can't be used to find the right variant.
        if (values.variants.hasVariants && values.configurations.tracksExpiry && productId && subdomain) {
          const dbVariantByKey = new Map(
            (result.payload?.variants ?? []).map((dbVariant) => [
              combinationKey(dbVariant.attributeValues.map((av) => av.attributeValueId)),
              dbVariant,
            ])
          );
          let anyBatchFailed = false;
          for (const variant of values.variants.variants) {
            if (!variant.trackInventory || variant.stock === null || variant.stock <= 0) continue;
            if (!variant.initialBatch?.branchId || !variant.initialBatch.expiryDate) continue;
            const dbVariant = dbVariantByKey.get(combinationKey(variant.attributeValueIds));
            if (!dbVariant) continue;
            const variantBatchResult = await createBatchAction(subdomain, {
              productId,
              variantId: dbVariant.id,
              branchId: variant.initialBatch.branchId,
              quantity: variant.stock,
              expiryDate: new Date(variant.initialBatch.expiryDate),
              receivedAt: new Date(),
              batchCode: variant.initialBatch.batchCode ?? null,
            });
            if (variantBatchResult.hasError) anyBatchFailed = true;
          }
          if (anyBatchFailed) {
            toast.warning(t("products.create.initialBatchWarning"));
          }
        }

        toast.success(t(PRODUCT_SUCCESS_MESSAGES.CREATE));
        onCreated?.();
        closeDialog();
        reset();
      } catch {
        toast.error(t(PRODUCT_ERROR_MESSAGES.CREATE_FAILED));
      } finally {
        setIsSubmitting(false);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, storeId, setIsSubmitting, closeDialog, reset, validateAllSteps, onCreated]);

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
