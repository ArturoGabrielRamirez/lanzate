"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { AlertTriangle, Box, Building2, ChevronDown, ImageIcon, Info, Link, Loader2, Lock, Pencil, ScanLine, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm, FormProvider, useWatch, type Resolver } from "react-hook-form";
import { toast } from "sonner";

import { InputField } from "@/features/global/components/form";
import { BarcodeScannerButton } from "@/features/global/components/media/camera/barcode-scanner-button";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import type { MediaItem } from "@/features/global/types/media.types";
import { slugify } from "@/features/global/utils";
import { checkProductNameAction } from "@/features/products/actions/check-product-name.action";
import { lookupBarcodeAction } from "@/features/products/actions/lookup-barcode.action";
import { useCreateProductContext } from "@/features/products/hooks";
import { productBasicInfoSchema } from "@/features/products/schemas/product.schema";
import type { CreateProductBasicInfo, ProductStatus } from "@/features/products/types";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/features/shadcn/components/ui/collapsible";
import { InputGroupButton } from "@/features/shadcn/components/ui/input-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/features/shadcn/components/ui/tooltip";

/**
 * BasicInfoStep - Step 1 of product creation
 *
 * Collects basic product information:
 * - Name and description
 * - URL slug (auto-generated from name, unlockable for manual edit)
 * - Brand, Status, and SEO fields (inside "Opciones avanzadas" collapsible)
 */
export function BasicInfoStep({ storeId }: { storeId?: string }) {
  const t = useTranslations("products.create.steps.basicInfo");
  const tStatus = useTranslations("products.status");
  const { values, setValues, setStepValid } = useCreateProductContext();
  const { basicInfo } = values;

  const methods = useForm<CreateProductBasicInfo>({
    resolver: yupResolver(productBasicInfoSchema) as Resolver<CreateProductBasicInfo>,
    defaultValues: basicInfo,
    mode: "onChange",
  });

  const { setValue, control, trigger, formState: { isValid } } = methods;

  const [slugLocked, setSlugLocked] = useState(true);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [showDuplicateWarning, setShowDuplicateWarning] = useState(false);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function handleBarcodeLookup(code: string) {
    const trimmed = code.trim();
    if (!trimmed) return;
    setIsLookingUp(true);
    try {
      const result = await lookupBarcodeAction(trimmed);
      if (result.hasError || !result.payload) {
        toast.info(t("barcodeLookupNoMatch"));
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
      if (data.name) {
        setValue("name", fullName, { shouldValidate: true });
      }
      if (data.brand) {
        setValue("brand", data.brand, { shouldValidate: true });
      }
      if (data.description) {
        setValue("description", data.description, { shouldValidate: true });
      }
      if (data.imageUrl && !methods.getValues("ogImageUrl")) {
        setValue("ogImageUrl", data.imageUrl, { shouldValidate: false });
      }
      if (data.brand && data.name && !methods.getValues("seoTitle")) {
        setValue("seoTitle", `${data.brand} - ${fullName}`, { shouldValidate: false });
      }
      // Force full revalidation — programmatic setValue doesn't always update isValid in RHF
      await trigger();
      const contextPatch: Parameters<typeof setValues>[0] = { lookupBarcode: trimmed };
      if (data.imageUrl && values.media.images.length === 0) {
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
      toast.success(t("barcodeLookupFound"));
    } catch {
      toast.info(t("barcodeLookupNoMatch"));
    } finally {
      setIsLookingUp(false);
    }
  }

  // Auto-generate slug from name when locked
  const name = useWatch({ control, name: "name" });
  useEffect(() => {
    if (name && slugLocked) {
      setValue("slug", slugify(name), { shouldValidate: true });
    }
  }, [name, slugLocked, setValue]);

  // Soft duplicate name check (debounced, non-blocking)
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!storeId || !name || name.trim().length < 2) {
      setShowDuplicateWarning(false);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      const result = await checkProductNameAction(storeId, name.trim());
      setShowDuplicateWarning(!result.hasError && (result.payload?.count ?? 0) > 0);
    }, 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [name, storeId]);

  // Sync form values and validation to context using generic hook
  useFormStepSync(
    control,
    isValid,
    1,
    (data) => setValues({ basicInfo: data }),
    setStepValid
  );

  return (
    <FormProvider {...methods}>
      <div className="space-y-6">
        {/* Barcode lookup — optional shortcut to pre-fill from product database */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            {isLookingUp
              ? <Loader2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground animate-spin pointer-events-none" />
              : <ScanLine className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            }
            <input
              type="text"
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleBarcodeLookup(barcodeInput);
                }
              }}
              placeholder={t("barcodeLookupPlaceholder")}
              disabled={isLookingUp}
              className="w-full pl-9 pr-3 h-10 rounded-md border border-input bg-background text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50"
            />
          </div>
          <BarcodeScannerButton
            onScan={(code) => {
              setBarcodeInput(code);
              handleBarcodeLookup(code);
            }}
            disabled={isLookingUp}
            tooltip={t("barcodeLookupScanTooltip")}
          />
        </div>

        <div className="grid gap-4">
          {/* Row 1: Name + Slug */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <InputField
                name="name"
                label={t("nameLabel")}
                placeholder={t("namePlaceholder")}
                isRequired
                autoFocus
                startIcon={<Box />}
                tooltip={t("nameTooltip")}
              />
              {showDuplicateWarning && (
                <p className="flex items-start gap-1.5 text-xs text-yellow-600 dark:text-yellow-400">
                  <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                  {t("duplicateNameWarning")}
                </p>
              )}
            </div>
            <InputField
              name="slug"
              label={t("slugLabel")}
              placeholder={t("slugPlaceholder")}
              isRequired
              readOnly={slugLocked}
              startIcon={<Link />}
              tooltip={t("slugTooltip")}
              endIcon={
                <InputGroupButton
                  variant="ghost"
                  size="icon-xs"
                  type="button"
                  aria-label={slugLocked ? t("slugEditAria") : t("slugLockAria")}
                  onClick={() => setSlugLocked((prev) => !prev)}
                >
                  {slugLocked ? (
                    <Pencil className="h-3.5 w-3.5" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                </InputGroupButton>
              }
            />
          </div>

          {/* Row 2: Description */}
          <InputField
            name="description"
            label={t("descriptionLabel")}
            placeholder={t("descriptionPlaceholder")}
            as="textarea"
          />

          {/* Row 3: Status — always visible */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 shrink-0">
              <label className="text-sm font-medium">{t("statusLabel")}</label>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs space-y-1">
                  <p>{t("statusTooltipDraft")}</p>
                  <p>{t("statusTooltipActive")}</p>
                  <p>{t("statusTooltipArchived")}</p>
                </TooltipContent>
              </Tooltip>
            </div>
            <select
              className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm h-10"
              value={basicInfo.status}
              onChange={(e) => {
                const status = e.target.value as ProductStatus;
                setValues({ basicInfo: { ...basicInfo, status } });
              }}
            >
              <option value="DRAFT">{tStatus("draft")}</option>
              <option value="ACTIVE">{tStatus("active")}</option>
              <option value="ARCHIVED">{tStatus("archived")}</option>
            </select>
          </div>
        </div>

        {/* Advanced: Brand + SEO */}
        <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
          <CollapsibleTrigger className="flex items-center gap-2 w-full text-left group">
            <div className="space-y-0.5">
              <h3 className="text-base font-semibold">{t("advancedTitle")}</h3>
              <p className="text-sm text-muted-foreground">
                {t("advancedDescription")}
              </p>
            </div>
            <ChevronDown
              className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ml-auto ${advancedOpen ? "rotate-180" : ""
                }`}
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-4 space-y-4">
            {/* Brand */}
            <InputField
              name="brand"
              label={t("brandLabel")}
              placeholder={t("brandPlaceholder")}
              startIcon={<Building2 />}
              tooltip={t("brandTooltip")}
            />

            {/* SEO fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InputField
                name="seoTitle"
                label={t("seoTitleLabel")}
                placeholder={t("seoTitlePlaceholder")}
                startIcon={<Search />}
                tooltip={t("seoTitleTooltip")}
              />
              <InputField
                name="ogImageUrl"
                label={t("ogImageLabel")}
                placeholder={t("ogImagePlaceholder")}
                startIcon={<ImageIcon />}
                tooltip={t("ogImageTooltip")}
              />
            </div>
            <InputField
              name="seoDescription"
              label={t("seoDescriptionLabel")}
              placeholder={t("seoDescriptionPlaceholder")}
              as="textarea"
              tooltip={t("seoDescriptionTooltip")}
            />
          </CollapsibleContent>
        </Collapsible>
      </div>
    </FormProvider>
  );
}
