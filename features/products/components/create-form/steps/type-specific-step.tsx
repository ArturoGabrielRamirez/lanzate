"use client";

import { ArrowLeftRight, ArrowUpDown, Box, CalendarX, Download, FileText, HardDrive, Layers, Link, Package, FileDown, Weight } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useTranslations } from "next-intl";
import { useForm, FormProvider } from "react-hook-form";

import { InputField, NumberField } from "@/features/global/components/form";
import { Item } from "@/features/global/components/item/item";
import { useStepValidation } from "@/features/global/multi-step-form/hooks";
import { useCreateProductContext } from "@/features/products/hooks";
import { Label } from "@/features/shadcn/components/ui/label";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/features/shadcn/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/features/shadcn/components/ui/select";

/**
 * TypeSpecificStep - Step 4 of product creation
 *
 * Handles product type configuration:
 * - Physical product: weight, dimensions
 * - Digital product: download URL, file info, expiration, download limit
 *
 * Digital product fields appear conditionally when is_digital is true.
 */
export function TypeSpecificStep() {
  const t = useTranslations("products.create.steps.typeSpecific");
  const { values, setValues, setStepValid } = useCreateProductContext();
  const { configurations } = values;
  const { isDigital, physical, digital } = configurations;

  // Step is always valid (settings are optional)
  useStepValidation(true, 4, setStepValid);

  const physicalMethods = useForm({
    defaultValues: {
      weight: physical?.weight ?? null,
      width: physical?.width ?? null,
      height: physical?.height ?? null,
      depth: physical?.depth ?? null,
    },
  });

  const digitalMethods = useForm({
    defaultValues: {
      downloadUrl: digital?.downloadUrl ?? "",
      fileName: digital?.fileName ?? "",
      fileType: digital?.fileType ?? "",
      fileSize: digital?.fileSize ?? 0,
      expirationDate: digital?.expirationDate
        ? new Date(digital.expirationDate).toISOString().split("T")[0]
        : "",
      downloadLimit: digital?.downloadLimit ?? null,
    },
  });

  /**
   * Toggle between physical and digital product
   */
  const handleTypeChange = (value: string) => {
    const isDigitalProduct = value === "digital";
    setValues({
      configurations: {
        ...configurations,
        isDigital: isDigitalProduct,
        physical: isDigitalProduct
          ? null
          : physical || {
            weight: null,
            weightUnit: "kg",
            width: null,
            widthUnit: "cm",
            height: null,
            heightUnit: "cm",
            depth: null,
            depthUnit: "cm",
          },
        digital: isDigitalProduct
          ? digital || {
            downloadUrl: "",
            fileName: "",
            fileType: "",
            fileSize: 0,
            expirationDate: null,
            downloadLimit: null,
          }
          : null,
      },
    });
  };

  /**
   * Update physical product config
   */
  const handlePhysicalChange = (
    field: keyof NonNullable<typeof physical>,
    value: string | number | null
  ) => {
    if (!physical) return;
    setValues({
      configurations: {
        ...configurations,
        physical: {
          ...physical,
          [field]: value,
        },
      },
    });
  };

  /**
   * Update digital product config
   */
  const handleDigitalChange = (
    field: keyof NonNullable<typeof digital>,
    value: string | number | Date | null
  ) => {
    if (!digital) return;
    setValues({
      configurations: {
        ...configurations,
        digital: {
          ...digital,
          [field]: value,
        },
      },
    });
  };

  return (
    <div className="space-y-6">

      {/* Product Type Selection */}
      <RadioGroup
        value={isDigital ? "digital" : "physical"}
        onValueChange={handleTypeChange}
        className="grid grid-cols-2 gap-3"
      >
        <RadioGroupItem value="physical" asChild>
          <Item
            layout="horizontal"
            size="md"
            icon={<Package className="size-5" />}
            iconVariant="primary"
            label={t("physicalLabel")}
            description={t("physicalDescription")}
            interactive
            hover="primary"
            selected={!isDigital}
            className={isDigital ? "opacity-50" : undefined}
          />
        </RadioGroupItem>

        <RadioGroupItem value="digital" asChild>
          <Item
            layout="horizontal"
            size="md"
            icon={<FileDown className="size-5" />}
            iconVariant="primary"
            label={t("digitalLabel")}
            description={t("digitalDescription")}
            interactive
            hover="primary"
            selected={isDigital}
            className={!isDigital ? "opacity-50" : undefined}
          />
        </RadioGroupItem>
      </RadioGroup>

      {/* Physical / Digital Product Settings */}
      <AnimatePresence mode="wait">
        {!isDigital && physical && (
          <motion.div
            key="physical"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="space-y-4"
          >
            <FormProvider {...physicalMethods}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Peso */}
                <div className="space-y-1.5">
                  <Label>{t("weightLabel")}</Label>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <NumberField
                        name="weight"
                        label={t("weightLabel")}
                        hideLabel
                        placeholder="0.00"
                        prefix={<Weight />}
                        min={0}
                        step={0.01}
                        autoFocus
                        onChange={(val) => handlePhysicalChange("weight", val)}
                      />
                    </div>
                    <Select
                      value={physical.weightUnit}
                      onValueChange={(value) =>
                        handlePhysicalChange(
                          "weightUnit",
                          value as "kg" | "lb" | "g" | "oz"
                        )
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

                {/* Ancho */}
                <div className="space-y-1.5">
                  <Label>{t("widthLabel")}</Label>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <NumberField
                        name="width"
                        label={t("widthLabel")}
                        hideLabel
                        placeholder="0.00"
                        prefix={<ArrowLeftRight />}
                        min={0}
                        step={0.01}
                        onChange={(val) => handlePhysicalChange("width", val)}
                      />
                    </div>
                    <Select
                      value={physical.widthUnit}
                      onValueChange={(value) =>
                        handlePhysicalChange("widthUnit", value as "cm" | "in" | "m")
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

                {/* Alto */}
                <div className="space-y-1.5">
                  <Label>{t("heightLabel")}</Label>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <NumberField
                        name="height"
                        label={t("heightLabel")}
                        hideLabel
                        placeholder="0.00"
                        prefix={<ArrowUpDown />}
                        min={0}
                        step={0.01}
                        onChange={(val) => handlePhysicalChange("height", val)}
                      />
                    </div>
                    <Select
                      value={physical.heightUnit}
                      onValueChange={(value) =>
                        handlePhysicalChange("heightUnit", value as "cm" | "in" | "m")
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

                {/* Profundidad */}
                <div className="space-y-1.5">
                  <Label>{t("depthLabel")}</Label>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <NumberField
                        name="depth"
                        label={t("depthLabel")}
                        hideLabel
                        placeholder="0.00"
                        prefix={<Box />}
                        min={0}
                        step={0.01}
                        onChange={(val) => handlePhysicalChange("depth", val)}
                      />
                    </div>
                    <Select
                      value={physical.depthUnit}
                      onValueChange={(value) =>
                        handlePhysicalChange("depthUnit", value as "cm" | "in" | "m")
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
            </FormProvider>
          </motion.div>
        )}

        {isDigital && digital && (
          <motion.div
            key="digital"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="space-y-4"
          >
            <FormProvider {...digitalMethods}>
              {/* Download URL */}
              <InputField
                name="downloadUrl"
                label={t("downloadUrlLabel")}
                placeholder={t("downloadUrlPlaceholder")}
                type="url"
                startIcon={<Link />}
                tooltip={t("downloadUrlTooltip")}
                autoFocus
                onChange={(e) => handleDigitalChange("downloadUrl", e.target.value)}
              />

              {/* File Info */}
              <div className="grid grid-cols-2 gap-4">
                <InputField
                  name="fileName"
                  label={t("fileNameLabel")}
                  placeholder={t("fileNamePlaceholder")}
                  startIcon={<FileText />}
                  onChange={(e) => handleDigitalChange("fileName", e.target.value)}
                />
                <InputField
                  name="fileType"
                  label={t("fileTypeLabel")}
                  placeholder={t("fileTypePlaceholder")}
                  startIcon={<Layers />}
                  tooltip={t("fileTypeTooltip")}
                  onChange={(e) => handleDigitalChange("fileType", e.target.value)}
                />
              </div>

              {/* File Size + Expiration */}
              <div className="grid grid-cols-2 gap-4">
                <NumberField
                  name="fileSize"
                  label={t("fileSizeLabel")}
                  placeholder="0"
                  prefix={<HardDrive />}
                  suffix="MB"
                  min={0}
                  step={0.01}
                  onChange={(val) => handleDigitalChange("fileSize", val ?? 0)}
                />
                <InputField
                  placeholder=""
                  name="expirationDate"
                  label={t("expirationDateLabel")}
                  type="date"
                  startIcon={<CalendarX />}
                  tooltip={t("expirationDateTooltip")}
                  onChange={(e) =>
                    handleDigitalChange(
                      "expirationDate",
                      e.target.value ? new Date(e.target.value) : null
                    )
                  }
                />
              </div>

              {/* Download Limit */}
              <NumberField
                name="downloadLimit"
                label={t("downloadLimitLabel")}
                placeholder={t("downloadLimitPlaceholder")}
                prefix={<Download />}
                allowDecimals={false}
                min={0}
                description={t("downloadLimitDescription")}
                onChange={(val) => handleDigitalChange("downloadLimit", val)}
              />
            </FormProvider>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
