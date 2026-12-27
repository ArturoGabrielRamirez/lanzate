"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { Box, Building2, ChevronDown, ImageIcon, Link, Lock, Pencil, Search } from "lucide-react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm, FormProvider, useWatch, type Resolver } from "react-hook-form";

import { InputField, SelectField } from "@/features/global/components/form";
import { Text } from "@/features/global/components/typography/text/text";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { slugify } from "@/features/global/utils";
import { checkProductNameAction } from "@/features/products/actions/check-product-name.action";
import { DuplicateNameNotice } from "@/features/products/components/create-form/duplicate-name-notice";
import { useCreateProductContext } from "@/features/products/hooks";
import { productBasicInfoSchema } from "@/features/products/schemas/product.schema";
import type { CreateProductBasicInfo } from "@/features/products/types";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/features/shadcn/components/ui/collapsible";
import { InputGroupButton } from "@/features/shadcn/components/ui/input-group";

/**
 * BasicInfoStep - Step 1 of product creation
 *
 * Collects basic product information:
 * - Name and description
 * - URL slug (auto-generated from name, unlockable for manual edit)
 * - Brand, Status, and SEO fields (inside "Opciones avanzadas" collapsible)
 */
export function BasicInfoStep({ storeId, excludeProductId }: { storeId?: string; excludeProductId?: string }) {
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
  const params = useParams();
  const subdomain = params.subdomain as string | undefined;
  const [duplicate, setDuplicate] = useState<{ count: number; match: { id: string; name: string } } | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Validate once on mount — RHF's isValid starts unvalidated even when
  // defaultValues already came pre-filled (barcode/AI scan), so without this
  // the Next button stays disabled until the user types something.
  useEffect(() => {
    trigger();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      setDuplicate(null);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      const result = await checkProductNameAction(storeId, name.trim(), excludeProductId);
      const payload = result.hasError ? null : result.payload;
      setDuplicate(payload && payload.count > 0 && payload.match ? { count: payload.count, match: payload.match } : null);
    }, 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [name, storeId, excludeProductId]);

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
              {duplicate && subdomain && <DuplicateNameNotice count={duplicate.count} match={duplicate.match} subdomain={subdomain} />}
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
          <SelectField
            name="status"
            label={t("statusLabel")}
            options={[
              { value: "DRAFT", label: tStatus("draft") },
              { value: "ACTIVE", label: tStatus("active") },
              { value: "ARCHIVED", label: tStatus("archived") },
            ]}
          />
        </div>

        {/* Advanced: Brand + SEO */}
        <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
          <CollapsibleTrigger className="flex items-center gap-2 w-full text-left group">
            <div className="space-y-0.5">
              <h3 className="text-base font-semibold">{t("advancedTitle")}</h3>
              <Text size="xs">
                {t("advancedDescription")}
              </Text>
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
