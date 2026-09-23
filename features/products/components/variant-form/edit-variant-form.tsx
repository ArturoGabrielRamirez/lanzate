"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpDown,
  Box,
  CalendarX,
  DollarSign,
  Download,
  FileText,
  HardDrive,
  Hash,
  Layers,
  Link,
  ScanLine,
  Weight,
} from "lucide-react";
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
import { Label } from "@/features/shadcn/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/features/shadcn/components/ui/select";

/**
 * EditVariantForm
 *
 * A flat React Hook Form for editing a single variant's pricing, SKU, barcode,
 * physical dimensions or digital file (depending on the parent product's type),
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
      weight: variant.weight,
      weightUnit: variant.weightUnit ?? "kg",
      width: variant.width,
      widthUnit: variant.widthUnit ?? "cm",
      height: variant.height,
      heightUnit: variant.heightUnit ?? "cm",
      depth: variant.depth,
      depthUnit: variant.depthUnit ?? "cm",
      downloadUrl: variant.downloadUrl,
      fileName: variant.fileName,
      fileType: variant.fileType,
      fileSize: variant.fileSize,
      expirationDate: variant.expirationDate,
      downloadLimit: variant.downloadLimit,
    },
    mode: "onChange",
  });

  const { handleSubmit, setValue, watch } = methods;

  const onSubmit = (data: EditVariantFormState) => {
    startTransition(async () => {
      const result = await updateVariantAction(variant.id, storeId, {
        sku: data.sku,
        price: data.price,
        promotionalPrice: data.promotionalPrice ?? null,
        cost: data.cost ?? null,
        barcode: data.barcode || null,
        ...(variant.isDigital
          ? {
              downloadUrl: data.downloadUrl || null,
              fileName: data.fileName || null,
              fileType: data.fileType || null,
              fileSize: data.fileSize ?? null,
              expirationDate: data.expirationDate ?? null,
              downloadLimit: data.downloadLimit ?? null,
            }
          : {
              weight: data.weight ?? null,
              weightUnit: data.weight != null ? data.weightUnit : null,
              width: data.width ?? null,
              widthUnit: data.width != null ? data.widthUnit : null,
              height: data.height ?? null,
              heightUnit: data.height != null ? data.heightUnit : null,
              depth: data.depth ?? null,
              depthUnit: data.depth != null ? data.depthUnit : null,
            }),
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

          {variant.isDigital ? (
            <div className="flex flex-col gap-3 border-t pt-4">
              <Text size="sm" className="font-medium">
                {t("digitalSectionTitle")}
              </Text>

              <InputField
                name="downloadUrl"
                label={t("downloadUrlLabel")}
                placeholder={t("downloadUrlPlaceholder")}
                type="url"
                startIcon={<Link className="h-4 w-4" />}
              />

              <div className="grid grid-cols-2 gap-3">
                <InputField
                  name="fileName"
                  label={t("fileNameLabel")}
                  placeholder={t("fileNamePlaceholder")}
                  startIcon={<FileText className="h-4 w-4" />}
                />
                <InputField
                  name="fileType"
                  label={t("fileTypeLabel")}
                  placeholder={t("fileTypePlaceholder")}
                  startIcon={<Layers className="h-4 w-4" />}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  name="fileSize"
                  label={t("fileSizeLabel")}
                  placeholder="0"
                  prefix={<HardDrive className="h-4 w-4" />}
                  suffix="MB"
                  min={0}
                  step={0.01}
                />
                <InputField
                  name="expirationDate"
                  label={t("expirationDateLabel")}
                  placeholder=""
                  type="date"
                  startIcon={<CalendarX className="h-4 w-4" />}
                  value={
                    watch("expirationDate")
                      ? new Date(watch("expirationDate")!).toISOString().split("T")[0]
                      : ""
                  }
                  onChange={(e) =>
                    setValue(
                      "expirationDate",
                      e.target.value ? new Date(e.target.value) : null,
                      { shouldValidate: true }
                    )
                  }
                />
              </div>

              <NumberField
                name="downloadLimit"
                label={t("downloadLimitLabel")}
                placeholder={t("downloadLimitPlaceholder")}
                prefix={<Download className="h-4 w-4" />}
                allowDecimals={false}
                min={0}
                description={t("downloadLimitDescription")}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-3 border-t pt-4">
              <Text size="sm" className="font-medium">
                {t("physicalSectionTitle")}
              </Text>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Weight */}
                <div className="space-y-1.5">
                  <Label>{t("weightLabel")}</Label>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <NumberField
                        name="weight"
                        label={t("weightLabel")}
                        hideLabel
                        placeholder="0.00"
                        prefix={<Weight className="h-4 w-4" />}
                        min={0}
                        step={0.01}
                      />
                    </div>
                    <Select
                      value={watch("weightUnit") ?? "kg"}
                      onValueChange={(value) =>
                        setValue("weightUnit", value as EditVariantFormState["weightUnit"])
                      }
                    >
                      <SelectTrigger className="w-22.5">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="kg">kg</SelectItem>
                        <SelectItem value="g">g</SelectItem>
                        <SelectItem value="lb">lb</SelectItem>
                        <SelectItem value="oz">oz</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Width */}
                <div className="space-y-1.5">
                  <Label>{t("widthLabel")}</Label>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <NumberField
                        name="width"
                        label={t("widthLabel")}
                        hideLabel
                        placeholder="0.00"
                        prefix={<ArrowLeftRight className="h-4 w-4" />}
                        min={0}
                        step={0.01}
                      />
                    </div>
                    <Select
                      value={watch("widthUnit") ?? "cm"}
                      onValueChange={(value) =>
                        setValue("widthUnit", value as EditVariantFormState["widthUnit"])
                      }
                    >
                      <SelectTrigger className="w-22.5">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cm">cm</SelectItem>
                        <SelectItem value="in">in</SelectItem>
                        <SelectItem value="m">m</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Height */}
                <div className="space-y-1.5">
                  <Label>{t("heightLabel")}</Label>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <NumberField
                        name="height"
                        label={t("heightLabel")}
                        hideLabel
                        placeholder="0.00"
                        prefix={<ArrowUpDown className="h-4 w-4" />}
                        min={0}
                        step={0.01}
                      />
                    </div>
                    <Select
                      value={watch("heightUnit") ?? "cm"}
                      onValueChange={(value) =>
                        setValue("heightUnit", value as EditVariantFormState["heightUnit"])
                      }
                    >
                      <SelectTrigger className="w-22.5">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cm">cm</SelectItem>
                        <SelectItem value="in">in</SelectItem>
                        <SelectItem value="m">m</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Depth */}
                <div className="space-y-1.5">
                  <Label>{t("depthLabel")}</Label>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <NumberField
                        name="depth"
                        label={t("depthLabel")}
                        hideLabel
                        placeholder="0.00"
                        prefix={<Box className="h-4 w-4" />}
                        min={0}
                        step={0.01}
                      />
                    </div>
                    <Select
                      value={watch("depthUnit") ?? "cm"}
                      onValueChange={(value) =>
                        setValue("depthUnit", value as EditVariantFormState["depthUnit"])
                      }
                    >
                      <SelectTrigger className="w-22.5">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cm">cm</SelectItem>
                        <SelectItem value="in">in</SelectItem>
                        <SelectItem value="m">m</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={onCancel}
              disabled={isPending}
              startIcon={<ArrowLeft className="size-3.5" />}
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
