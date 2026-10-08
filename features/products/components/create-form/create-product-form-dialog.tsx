"use client";

import { useCallback, useState } from "react";

import {
  Dialog,
  DialogTrigger,
} from "@/features/global/components/dialog/dialog";
import { useCreateProductContext } from "@/features/products/components";
import { AiCreateProductContent } from "@/features/products/components/create-form/ai-create-product-content";
import { CreateProductFormContent } from "@/features/products/components/create-form/create-product-form-content";
import { CreateProductMethodSelectionContent } from "@/features/products/components/create-form/create-product-method-selection-content";
import { ScanProductContent } from "@/features/products/components/create-form/scan-product-content";
import {
  CREATE_PRODUCT_INITIAL_VALUES,
} from "@/features/products/constants/create-product-form";
import type {
  CreateProductFormDialogProps,
  CreateProductMethod,
  CreateProductDialogPhase,
  CreateProductOption,
} from "@/features/products/types";
import type { ScanProductResult } from "@/features/products/types/scan-product.types";
import { generateVariantCombinations } from "@/features/products/utils/generate-variant-combinations";

/**
 * CreateProductFormDialog - Dialog wrapper for the product creation form
 *
 * Handles dialog open/close state via context.
 * Phase "method": Method selection (scan, AI, manual).
 * Phase "scan": AI-powered camera scan flow (camera → processing → confirmation).
 * Phase "ai": AI text creation flow (textarea → processing → form).
 * Phase "form": Multi-step product creation form (pre-filled or empty).
 */
export function CreateProductFormDialog({
  trigger,
  storeId,
}: CreateProductFormDialogProps) {
  const { isOpen, openDialog, closeDialog, setValues } = useCreateProductContext();
  const [phase, setPhase] = useState<CreateProductDialogPhase>("method");

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        openDialog();
      } else {
        closeDialog();
        setPhase("method");
      }
    },
    [openDialog, closeDialog]
  );

  const handleMethodContinue = useCallback((method: CreateProductMethod) => {
    if (method === "scan") {
      setPhase("scan");
    } else if (method === "ai") {
      setPhase("ai");
    } else {
      setPhase("form");
    }
  }, []);

  const prefillAndGoToForm = useCallback(
    (result: ScanProductResult) => {
      const init = CREATE_PRODUCT_INITIAL_VALUES;

      const options: CreateProductOption[] = result.suggestedVariants.map((sv) => ({
        id: crypto.randomUUID(),
        name: sv.optionName,
        type: "TEXT" as const,
        values: sv.values.map((v) => ({ id: crypto.randomUUID(), value: v })),
      }));
      const hasVariants = options.length > 0;

      setValues({
        basicInfo: {
          ...init.basicInfo,
          name: result.name,
          description: result.description,
          brand: result.brand,
        },
        variants: {
          ...init.variants,
          hasVariants,
          options,
          variants: hasVariants ? generateVariantCombinations(options) : [],
          simpleVariant: {
            ...init.variants.simpleVariant,
            price: hasVariants ? null : (result.estimatedPrice ?? null),
          },
        },
      });
      setPhase("form");
    },
    [setValues]
  );

  const handleCancel = useCallback(() => {
    closeDialog();
    setPhase("method");
  }, [closeDialog]);

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange} responsive="drawer-mobile">
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}

      {phase === "method" && (
        <CreateProductMethodSelectionContent
          onContinue={handleMethodContinue}
          onCancel={handleCancel}
        />
      )}

      {phase === "scan" && (
        <ScanProductContent
          onComplete={prefillAndGoToForm}
          onGoBack={() => setPhase("method")}
          onCancel={handleCancel}
        />
      )}

      {phase === "ai" && (
        <AiCreateProductContent
          onComplete={prefillAndGoToForm}
          onGoBack={() => setPhase("method")}
          onCancel={handleCancel}
        />
      )}

      {phase === "form" && (
        <CreateProductFormContent
          storeId={storeId}
          onGoBack={() => setPhase("method")}
          onCancel={handleCancel}
        />
      )}
    </Dialog>
  );
}
