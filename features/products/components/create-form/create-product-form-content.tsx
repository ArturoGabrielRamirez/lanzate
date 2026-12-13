"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { startTransition, useCallback, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/features/global/components/button/button";
import { DialogContent } from "@/features/global/components/dialog/dialog";
import { useMultiStepFormKeyboard } from "@/features/global/hooks/use-multi-step-form-keyboard";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { createProductAction } from "@/features/products/actions";
import { CreateProductDialogHeader } from "@/features/products/components/create-form/create-product-dialog-header";
import { ProductFormContent } from "@/features/products/components/shared/product-form-content";
import { PRODUCT_SUCCESS_MESSAGES, PRODUCT_ERROR_MESSAGES } from "@/features/products/constants";
import { useCreateProductContext } from "@/features/products/hooks";
import type { CreateProductFormContentProps } from "@/features/products/types";
import { mapFormStateToActionInput } from "@/features/products/utils";
import { useRouter } from "@/i18n/navigation";

/**
 * CreateProductFormContent - Form content for the create product dialog.
 *
 * Thin wrapper over ProductFormContent. Owns the submit logic (createProductAction).
 * Initial lotes of a product that tracks expiry travel inside that same call
 * and are created in the product's transaction (A9) — nothing is created after it.
 */
export function CreateProductFormContent({ storeId, onGoBack, onCancel, onCreated, isFirstProduct = false }: CreateProductFormContentProps) {
  const t = useTranslations();
  const router = useRouter();
  const { subdomain } = useParams<{ subdomain?: string }>();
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

  // Open state of the "?" panel in the header. It lives here so Esc can close just the panel (not go back a step).
  // It closes when the step changes (adjusted during render, like the header's `key={step}` did).
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpStep, setHelpStep] = useState(step);
  if (helpStep !== step) {
    setHelpStep(step);
    setHelpOpen(false);
  }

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

        // A store with several branches is told which one got the stock
        const stockBranch = result.messageValues?.branch;
        const createdMessage = stockBranch
          ? t(PRODUCT_SUCCESS_MESSAGES.CREATE_WITH_BRANCH, { branch: String(stockBranch) })
          : t(PRODUCT_SUCCESS_MESSAGES.CREATE);
        // The store's first product offers to open its detail (where the product vs variant note is)
        const createdProductId = result.payload?.id;
        if (isFirstProduct && subdomain && createdProductId) {
          // The action is the global Button (Sonner's own action button is unstyled grey); it closes the toast it lives in.
          // Sonner draws a React action as is (no wrapper), so `ml-auto` sends it to the right and the text gets a margin
          const toastId = toast.success(createdMessage, {
            classNames: { content: "mr-4" },
            action: (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="ml-auto"
                onClick={() => {
                  toast.dismiss(toastId);
                  router.push(`/stores/${subdomain}/products/${createdProductId}`);
                }}
              >
                {t("onboarding.guides.productCreated.viewAction")}
              </Button>
            ),
          });
        } else {
          toast.success(createdMessage);
        }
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
  }, [values, storeId, setIsSubmitting, closeDialog, reset, validateAllSteps, onCreated, isFirstProduct, subdomain, router]);

  useMultiStepFormKeyboard({
    step,
    totalSteps,
    isStepValid,
    onNext: handleKeyboardNext,
    onBack: handleKeyboardBack,
    onClose: closeDialog,
    onSubmit: handleComplete,
    // With the "?" panel open, Esc belongs to the panel (see onEscapeKeyDown below)
    disabled: isSubmitting || helpOpen,
  });

  const handleEscapeKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!helpOpen) return;
      // Keep the dialog open; the first Esc only closes the panel
      event.preventDefault();
      // Deferred so the step hotkey (same keydown) still sees `disabled` and does not go back a step
      window.setTimeout(() => setHelpOpen(false), 0);
    },
    [helpOpen],
  );

  return (
    <DialogContent
      size="xl"
      scroll="own"
      className="[--dialog-gutter:2.25rem] max-lg:[--dialog-gutter:0.75rem]"
      onEscapeKeyDown={handleEscapeKeyDown}
    >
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
        headerComponent={<CreateProductDialogHeader helpOpen={helpOpen} onHelpOpenChange={setHelpOpen} />}
      />
    </DialogContent>
  );
}
