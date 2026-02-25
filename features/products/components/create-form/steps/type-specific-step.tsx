"use client";

import { Package, FileDown } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useForm, FormProvider } from "react-hook-form";

import { NumberField } from "@/features/global/components/form/number-field";
import { Item } from "@/features/global/components/item/item";
import { useStepValidation } from "@/features/global/multi-step-form/hooks";
import { useCreateProductContext } from "@/features/products/hooks";
import { Input } from "@/features/shadcn/components/ui/input";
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
            label="Producto Físico"
            description="Requiere envío y tiene dimensiones físicas."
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
            label="Producto Digital"
            description="Descarga instantánea, sin envío físico."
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
              <div className="grid grid-cols-2 gap-4">
                {/* Peso */}
                <div className="space-y-1.5">
                  <Label>Peso</Label>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <NumberField
                        name="weight"
                        label="Peso"
                        hideLabel
                        placeholder="0.00"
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
                  <Label>Ancho</Label>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <NumberField
                        name="width"
                        label="Ancho"
                        hideLabel
                        placeholder="0.00"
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
                  <Label>Alto</Label>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <NumberField
                        name="height"
                        label="Alto"
                        hideLabel
                        placeholder="0.00"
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
                  <Label>Profundidad</Label>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <NumberField
                        name="depth"
                        label="Profundidad"
                        hideLabel
                        placeholder="0.00"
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
            {/* Download URL */}
            <div className="space-y-2">
              <Label>URL de descarga</Label>
              <Input
                type="url"
                placeholder="https://..."
                value={digital.downloadUrl}
                autoFocus
                onChange={(e) =>
                  handleDigitalChange("downloadUrl", e.target.value)
                }
              />
              <p className="text-xs text-muted-foreground">
                URL del archivo que se enviara al comprador.
              </p>
            </div>

            {/* File Info */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nombre del archivo</Label>
                <Input
                  placeholder="mi-archivo.pdf"
                  value={digital.fileName}
                  onChange={(e) =>
                    handleDigitalChange("fileName", e.target.value)
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Tipo de archivo</Label>
                <Input
                  placeholder="PDF, ZIP, MP3..."
                  value={digital.fileType}
                  onChange={(e) =>
                    handleDigitalChange("fileType", e.target.value)
                  }
                />
              </div>
            </div>

            {/* File Size */}
            <div className="space-y-2">
              <Label>Tamano del archivo (MB)</Label>
              <Input
                type="number"
                placeholder="0"
                value={digital.fileSize || ""}
                onChange={(e) =>
                  handleDigitalChange(
                    "fileSize",
                    e.target.value ? parseFloat(e.target.value) : 0
                  )
                }
              />
            </div>

            {/* Expiration Date */}
            <div className="space-y-2">
              <Label>Fecha de expiracion (opcional)</Label>
              <Input
                type="date"
                value={
                  digital.expirationDate
                    ? new Date(digital.expirationDate).toISOString().split("T")[0]
                    : ""
                }
                onChange={(e) =>
                  handleDigitalChange(
                    "expirationDate",
                    e.target.value ? new Date(e.target.value) : null
                  )
                }
              />
              <p className="text-xs text-muted-foreground">
                Despues de esta fecha, el enlace de descarga dejara de funcionar.
              </p>
            </div>

            {/* Download Limit */}
            <div className="space-y-2">
              <Label>Limite de descargas (opcional)</Label>
              <Input
                type="number"
                placeholder="Sin limite"
                value={digital.downloadLimit ?? ""}
                onChange={(e) =>
                  handleDigitalChange(
                    "downloadLimit",
                    e.target.value ? parseInt(e.target.value) : null
                  )
                }
              />
              <p className="text-xs text-muted-foreground">
                Numero maximo de veces que el comprador puede descargar el
                archivo.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
