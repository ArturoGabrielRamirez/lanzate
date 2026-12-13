"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogTrigger,
} from "@/features/global/components/dialog/dialog";
import { useDiscardUnsavedMediaOnClose } from "@/features/global/hooks/media/use-discard-unsaved-media-on-close";
import type { MediaItem } from "@/features/global/types/media.types";
import { GUIDE_IDS } from "@/features/onboarding/guides/constants/guide-ids.constants";
import { useFirstTimeGuide } from "@/features/onboarding/guides/hooks/use-first-time-guide";
import { lookupBarcodeAction } from "@/features/products/actions/lookup-barcode.action";
import { CreateProductDialogLoading } from "@/features/products/components/create-form/create-product-dialog-loading";
import { ProductModelDialog } from "@/features/products/components/guides/product-model-dialog";
import {
  CREATE_PRODUCT_INITIAL_VALUES,
} from "@/features/products/constants/create-product-form";
import { useCreateProductContext } from "@/features/products/hooks";
import type {
  CreateProductFormDialogProps,
  CreateProductMethod,
  CreateProductDialogPhase,
  CreateProductOption,
} from "@/features/products/types";
import type { ScanProductResult } from "@/features/products/types/scan-product.types";
import { generateVariantCombinations } from "@/features/products/utils/generate-variant-combinations";
import { getUnsavedProductImageUrls } from "@/features/products/utils/get-unsaved-product-image-urls";
import {
  loadAiCreateProductContent,
  loadBarcodeManualEntryDialog,
  loadBarcodeScannerDialog,
  loadCreateProductFormContent,
  loadMethodSelectionContent,
  loadProductImportContent,
  loadScanProductContent,
  preloadCreateProductDialog,
} from "@/features/products/utils/preload-product-forms";

// Every phase is loaded on demand: this dialog is mounted by the store header on every store page,
// and its contents (the 4-step form, scan/AI/import flows) used to ship with all of them.
const loading = () => <CreateProductDialogLoading />;
const CreateProductMethodSelectionContent = dynamic(
  () => loadMethodSelectionContent().then((m) => m.CreateProductMethodSelectionContent),
  { ssr: false, loading }
);
const ScanProductContent = dynamic(
  () => loadScanProductContent().then((m) => m.ScanProductContent),
  { ssr: false, loading }
);
const AiCreateProductContent = dynamic(
  () => loadAiCreateProductContent().then((m) => m.AiCreateProductContent),
  { ssr: false, loading }
);
const ProductImportContent = dynamic(
  () => loadProductImportContent().then((m) => m.ProductImportContent),
  { ssr: false, loading }
);
const CreateProductFormContent = dynamic(
  () => loadCreateProductFormContent().then((m) => m.CreateProductFormContent),
  { ssr: false, loading }
);
// Nested dialogs: nothing to show while they load (they open over the method screen)
const BarcodeScannerDialog = dynamic(
  () => loadBarcodeScannerDialog().then((m) => m.BarcodeScannerDialog),
  { ssr: false }
);
const BarcodeManualEntryDialog = dynamic(
  () => loadBarcodeManualEntryDialog().then((m) => m.BarcodeManualEntryDialog),
  { ssr: false }
);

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
  isFirstProduct,
  onCreated,
}: CreateProductFormDialogProps) {
  const { isOpen, openDialog, closeDialog, setValues, values } = useCreateProductContext();
  const [phase, setPhase] = useState<CreateProductDialogPhase>("method");
  const [barcodeScannerOpen, setBarcodeScannerOpen] = useState(false);
  const [barcodeManualOpen, setBarcodeManualOpen] = useState(false);
  const t = useTranslations("products.create.methodSelection");

  // The phases are only mounted once the dialog has been opened (so closing keeps its exit
  // animation). Before that nothing of them is rendered, and their code is never requested.
  const [hasOpened, setHasOpened] = useState(isOpen);
  if (isOpen && !hasOpened) setHasOpened(true);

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

  // First product of the store, first time: the product vs variant guide shows BEFORE this dialog.
  // It is an on-demand guide (it opens from the user's own click on the trigger), so it does not go
  // through the guide manager, which only arbitrates guides that appear on their own over a screen.
  // `guideOpen` is local because the flag is written as soon as it closes, and `shouldShow` would
  // drop the dialog before its exit animation.
  const productModelGuide = useFirstTimeGuide({
    guideId: GUIDE_IDS.productModelDialog,
    eligible: isFirstProduct === true,
  });
  const [guideOpen, setGuideOpen] = useState(false);
  // Never on top of a form the user already started (the draft survives closing the dialog)
  const hasDraft = values.basicInfo.name.trim() !== "";

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        if (productModelGuide.shouldShow && !hasDraft) {
          setGuideOpen(true);
          return;
        }
        openDialog();
      } else {
        closeDialog();
        setPhase("method");
      }
    },
    [openDialog, closeDialog, productModelGuide.shouldShow, hasDraft]
  );

  // Every way of closing the guide (Esc, X, outside click, "Ahora no", the main button) writes the flag
  const dismissGuide = productModelGuide.dismiss;
  const handleGuideDismiss = useCallback(() => {
    setGuideOpen(false);
    dismissGuide();
  }, [dismissGuide]);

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
    <>
    {isFirstProduct === true && (
      <ProductModelDialog open={guideOpen} onDismiss={handleGuideDismiss} onStart={openDialog} />
    )}
    <Dialog open={isOpen} onOpenChange={handleOpenChange} responsive="drawer-mobile">
      {trigger && (
        <DialogTrigger
          asChild
          onPointerEnter={preloadCreateProductDialog}
          onFocus={preloadCreateProductDialog}
          onTouchStart={preloadCreateProductDialog}
        >
          {trigger}
        </DialogTrigger>
      )}

      {hasOpened && phase === "method" && (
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
          onCreated={() => {
            markSaved();
            onCreated?.();
          }}
          isFirstProduct={isFirstProduct}
        />
      )}

      {/* nested — these open from inside this dialog's own drawer-mobile; vaul's
          NestedRoot makes the outer drawer scale back instead of both closing. */}
      {hasOpened && (
        <>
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
        </>
      )}
    </Dialog>
    </>
  );
}
