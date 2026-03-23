"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { DollarSign, Hash, ScanLine } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { FormProvider, useForm, type Resolver } from "react-hook-form";
import { toast } from "sonner";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { Container } from "@/features/global/components/container";
import { InputField, NumberField } from "@/features/global/components/form";
import { BarcodeScannerButton } from "@/features/global/components/media/camera/barcode-scanner-button";
import { Text } from "@/features/global/components/typography/text/text";
import { updateVariantAction } from "@/features/products/actions/update-variant.action";
import { editVariantSchema } from "@/features/products/schemas/edit-variant.schema";
import type {
  EditVariantFormProps,
  EditVariantFormState,
} from "@/features/products/types/edit-variant-form.types";

/**
 * EditVariantForm
 *
 * A flat React Hook Form for editing a single variant's pricing, SKU, barcode,
 * and per-branch inventory. The attribute combination is read-only.
 */
export function EditVariantForm({
  variant,
  storeId,
  onSuccess,
  onCancel,
}: EditVariantFormProps) {
  const t = useTranslations("products.editVariant");
  const [isPending, startTransition] = useTransition();

  const methods = useForm<EditVariantFormState>({
    resolver: yupResolver(editVariantSchema) as Resolver<EditVariantFormState>,
    defaultValues: {
      sku: variant.sku,
      price: variant.price,
      promotionalPrice: variant.promotionalPrice,
      cost: variant.cost,
      barcode: variant.barcode ?? "",
    },
    mode: "onChange",
  });

  const { handleSubmit, setValue } = methods;

  const onSubmit = (data: EditVariantFormState) => {
    startTransition(async () => {
      const result = await updateVariantAction(variant.id, storeId, {
        sku: data.sku,
        price: data.price,
        promotionalPrice: data.promotionalPrice ?? null,
        cost: data.cost ?? null,
        barcode: data.barcode || null,
      });

      if (result.hasError) {
        toast.error(t("error"));
        return;
      }

      toast.success(t("success"));
      onSuccess();
    });
  };

  return (
    <FormProvider {...methods}>
      <Container>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">

          {/* Attribute combination — read-only identifier */}
          {variant.attributeCombination && (
            <div className="flex flex-col gap-1">
              <Text size="xs" className="text-muted-foreground">
                {t("variantLabel")}
              </Text>
              <Badge variant="secondary" className="w-fit text-sm font-medium">
                {variant.attributeCombination}
              </Badge>
            </div>
          )}

          {/* SKU */}
          <InputField
            name="sku"
            label={t("skuLabel")}
            placeholder={t("skuPlaceholder")}
            startIcon={<Hash className="h-4 w-4" />}
            isRequired
          />

          {/* Price row */}
          <div className="grid grid-cols-2 gap-3">
            <NumberField
              name="price"
              label={t("priceLabel")}
              prefix={<DollarSign className="h-4 w-4" />}
              min={0}
              step={0.01}
              isRequired
            />
            <NumberField
              name="promotionalPrice"
              label={t("promotionalPriceLabel")}
              prefix={<DollarSign className="h-4 w-4" />}
              min={0}
              step={0.01}
            />
          </div>

          {/* Cost */}
          <NumberField
            name="cost"
            label={t("costLabel")}
            prefix={<DollarSign className="h-4 w-4" />}
            min={0}
            step={0.01}
            description={t("costDescription")}
          />

          {/* Barcode */}
          <InputField
            name="barcode"
            label={t("barcodeLabel")}
            placeholder={t("barcodePlaceholder")}
            startIcon={<ScanLine className="h-4 w-4" />}
            endIcon={
              <BarcodeScannerButton
                onScan={(code) => setValue("barcode", code)}
              />
            }
          />

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onCancel}
              disabled={isPending}
            >
              {t("cancelButton")}
            </Button>
            <Button type="submit" size="sm" isLoading={isPending}>
              {t("saveButton")}
            </Button>
          </div>
        </form>
      </Container>
    </FormProvider>
  );
}
