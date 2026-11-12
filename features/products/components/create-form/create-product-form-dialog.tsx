"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogTrigger,
} from "@/features/global/components/dialog/dialog";
import { BarcodeManualEntryDialog } from "@/features/global/components/media/camera/barcode-manual-entry-dialog";
import { BarcodeScannerDialog } from "@/features/global/components/media/camera/barcode-scanner-dialog";
import { useDiscardUnsavedMediaOnClose } from "@/features/global/hooks/media/use-discard-unsaved-media-on-close";
import type { MediaItem } from "@/features/global/types/media.types";
import { ProductImportContent } from "@/features/product-import/components/product-import-content";
import { lookupBarcodeAction } from "@/features/products/actions/lookup-barcode.action";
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
import { getUnsavedProductImageUrls } from "@/features/products/utils/get-unsaved-product-image-urls";

/**
 * CreateProductFormDialog - Dialog wrapper for the product creation form
 *
 * Handles dialog open/close state via context.
 * Phase "method": Method selection (barcode, scan, AI, manual).
 * Phase "scan": AI-powered camera scan flow (camera → processing → confirmation).
 * Phase "ai": AI text creation flow (textarea → processing → form).
 * Phase "import": Bulk import of products from a CSV file (pick -> preview -> chunks -> result).
 * Phase "form": Multi-step product creation form (pre-filled or empty).
 *
 * Barcode scanning isn't a phase of its own — it's an immediate action from the
 * method screen (camera dialog, with a "write manually" fallback dialog), and a
 * successful scan/entry jumps straight to "form" via handleBarcodeCode, same as
 * prefillAndGoToForm does for scan/ai.
 */
export function CreateProductFormDialog({
  trigger,
  storeId,
}: CreateProductFormDialogProps) {
  const { isOpen, openDialog, closeDialog, setValues, values } = useCreateProductContext();
  const [phase, setPhase] = useState<CreateProductDialogPhase>("method");
  const [barcodeScannerOpen, setBarcodeScannerOpen] = useState(false);
  const [barcodeManualOpen, setBarcodeManualOpen] = useState(false);
  const t = useTranslations("products.create.methodSelection");

  // Images are uploaded as soon as they are chosen: if the dialog is closed without creating the
  // product they are deleted, and the draft forgets them (it is kept for when the dialog reopens)
  const imagesRef = useRef<MediaItem[]>(values.media.images);
  useEffect(() => {
    imagesRef.current = values.media.images;
  }, [values.media.images]);
  const { markSaved } = useDiscardUnsavedMediaOnClose({
    isOpen,
    getUnsavedFiles: () =>
      getUnsavedProductImageUrls([], imagesRef.current).map((url) => ({ url, uploadType: "product-image" as const })),
    onDiscarded: () => setValues({ media: { images: [] } }),
  });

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
    if (method === "barcode") {
      setBarcodeScannerOpen(true);
    } else if (method === "scan") {
      setPhase("scan");
    } else if (method === "ai") {
      setPhase("ai");
    } else if (method === "import") {
      setPhase("import");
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

  const handleBarcodeCode = useCallback(
    async (code: string) => {
      const trimmed = code.trim();
      if (!trimmed) return;

      setBarcodeScannerOpen(false);
      setBarcodeManualOpen(false);

      const result = await lookupBarcodeAction(trimmed);
      const init = CREATE_PRODUCT_INITIAL_VALUES;

      if (result.hasError || !result.payload) {
        toast.info(t("barcodeNoMatch"));
        setValues({ lookupBarcode: trimmed });
        setPhase("form");
        return;
      }

      const data = result.payload;
      // Avoid duplicating quantity when it's already embedded in the name (common in SEPA data)
      const quantityNumeric = data.quantity?.match(/\d+/)?.[0];
      const quantityAlreadyInName = quantityNumeric
        ? data.name.toLowerCase().includes(quantityNumeric)
        : false;
      const fullName = (data.quantity && !quantityAlreadyInName)
        ? `${data.name} ${data.quantity}`
        : data.name;

      const contextPatch: Parameters<typeof setValues>[0] = {
        basicInfo: {
          ...init.basicInfo,
          ...(data.name && { name: fullName }),
          ...(data.brand && { brand: data.brand }),
          ...(data.description && { description: data.description }),
          ...(data.imageUrl && { ogImageUrl: data.imageUrl }),
          ...(data.brand && data.name && { seoTitle: `${data.brand} - ${fullName}` }),
        },
        lookupBarcode: trimmed,
      };

      if (data.imageUrl) {
        const lookupImage: MediaItem = {
          id: `lookup-${trimmed}`,
          url: data.imageUrl,
          altText: data.name ?? '',
          position: 0,
          isPrimary: true,
          status: 'uploaded',
        };
        contextPatch.media = { images: [lookupImage] };
      }

      setValues(contextPatch);
      toast.success(t("barcodeFound"));
      setPhase("form");
    },
    [setValues, t]
  );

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

      {phase === "import" && (
        <ProductImportContent
          storeId={storeId}
          onGoBack={() => setPhase("method")}
          onCancel={handleCancel}
        />
      )}

      {phase === "form" && (
        <CreateProductFormContent
          storeId={storeId}
          onGoBack={() => setPhase("method")}
          onCancel={handleCancel}
          onCreated={markSaved}
        />
      )}

      {/* nested — these open from inside this dialog's own drawer-mobile; vaul's
          NestedRoot makes the outer drawer scale back instead of both closing. */}
      <BarcodeScannerDialog
        open={barcodeScannerOpen}
        onOpenChange={setBarcodeScannerOpen}
        onScan={handleBarcodeCode}
        onManualEntry={() => {
          setBarcodeScannerOpen(false);
          setBarcodeManualOpen(true);
        }}
        onGoBack={() => setBarcodeScannerOpen(false)}
        nested
      />
      <BarcodeManualEntryDialog
        open={barcodeManualOpen}
        onOpenChange={setBarcodeManualOpen}
        onSubmit={handleBarcodeCode}
        nested
      />
    </Dialog>
  );
}
