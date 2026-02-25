"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { Layers, Package, Plus, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useEffect, useState, useCallback } from "react";
import { useForm, FormProvider } from "react-hook-form";
import { v4 as uuidv4 } from "uuid";

import { Button } from "@/features/global/components/button/button";
import { Item } from "@/features/global/components/item/item";
import { NumberField } from "@/features/global/components/form";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { useCreateProductContext } from "@/features/products/hooks";
import { simpleVariantSchema } from "@/features/products/schemas";
import type {
  CreateProductOption,
  CreateProductOptionValue,
  CreateProductSimpleVariant,
  CreateProductVariantForm,
} from "@/features/products/types";
import { generateVariantCombinations } from "@/features/products/utils";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/features/shadcn/components/ui/collapsible";
import { Input } from "@/features/shadcn/components/ui/input";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/features/shadcn/components/ui/radio-group";

/**
 * OptionsVariantsStep - Step 3 of product creation
 *
 * Handles product options and variants:
 * - Choice cards to select simple product vs product with variants
 * - Simple product: price, stock, SKU, barcode fields
 * - With variants: add/remove options, generate variant combinations,
 *   set price/stock/sku per variant
 */
export function OptionsVariantsStep() {
  const { values, setValues, setStepValid } = useCreateProductContext();
  const { variants } = values;
  const { hasVariants, options, variants: variantsList, simpleVariant } = variants;

  const [expandedOptions, setExpandedOptions] = useState<Set<string>>(
    new Set()
  );

  // Local RHF form for simple variant (price & stock)
  const simpleVariantMethods = useForm<CreateProductSimpleVariant>({
    resolver: yupResolver(simpleVariantSchema),
    defaultValues: simpleVariant,
    mode: "onChange",
  });
  const { control, formState: { isValid: simpleVariantIsValid } } = simpleVariantMethods;

  // Sync simple variant values and validation → context (only when !hasVariants)
  useFormStepSync(
    control,
    simpleVariantIsValid,
    3,
    (data) => setValues({ variants: { ...variants, simpleVariant: data } }),
    (step, valid) => { if (!hasVariants) setStepValid(step, valid); }
  );

  // Step validity for hasVariants mode
  useEffect(() => {
    if (hasVariants) {
      const hasValidVariant = variantsList.some((v) => v.price > 0);
      setStepValid(3, hasValidVariant);
    }
  }, [hasVariants, variantsList, setStepValid]);

  /**
   * Toggle variants on/off (preserves simpleVariant data)
   */
  const handleToggleVariants = (enabled: boolean) => {
    setValues({
      variants: {
        ...variants,
        hasVariants: enabled,
        options: enabled ? options : [],
        variants: enabled ? variantsList : [],
      },
    });
  };

  /**
   * Update a simple variant field
   */
  const handleSimpleVariantChange = (
    field: keyof typeof simpleVariant,
    value: string | number | null
  ) => {
    setValues({
      variants: {
        ...variants,
        simpleVariant: {
          ...simpleVariant,
          [field]: value,
        },
      },
    });
  };

  /**
   * Add a new option (attribute)
   */
  const handleAddOption = () => {
    const newOption: CreateProductOption = {
      id: uuidv4(),
      name: "",
      type: "TEXT",
      values: [],
    };
    setValues({
      variants: {
        ...variants,
        options: [...options, newOption],
      },
    });
    setExpandedOptions((prev) => new Set([...prev, newOption.id]));
  };

  /**
   * Update an option's name
   */
  const handleUpdateOptionName = (optionId: string, name: string) => {
    const updatedOptions = options.map((opt) =>
      opt.id === optionId ? { ...opt, name } : opt
    );
    setValues({
      variants: {
        ...variants,
        options: updatedOptions,
      },
    });
  };

  /**
   * Remove an option
   */
  const handleRemoveOption = (optionId: string) => {
    const updatedOptions = options.filter((opt) => opt.id !== optionId);
    const newVariants = generateVariantCombinations(updatedOptions);
    setValues({
      variants: {
        ...variants,
        options: updatedOptions,
        variants: newVariants,
      },
    });
  };

  /**
   * Add a value to an option
   */
  const handleAddValue = (optionId: string) => {
    const newValue: CreateProductOptionValue = {
      id: uuidv4(),
      value: "",
    };
    const updatedOptions = options.map((opt) =>
      opt.id === optionId
        ? { ...opt, values: [...opt.values, newValue] }
        : opt
    );
    setValues({
      variants: {
        ...variants,
        options: updatedOptions,
      },
    });
  };

  /**
   * Update a value
   */
  const handleUpdateValue = (
    optionId: string,
    valueId: string,
    newValue: string
  ) => {
    const updatedOptions = options.map((opt) =>
      opt.id === optionId
        ? {
            ...opt,
            values: opt.values.map((v) =>
              v.id === valueId ? { ...v, value: newValue } : v
            ),
          }
        : opt
    );
    setValues({
      variants: {
        ...variants,
        options: updatedOptions,
      },
    });
  };

  /**
   * Remove a value from an option
   */
  const handleRemoveValue = (optionId: string, valueId: string) => {
    const updatedOptions = options.map((opt) =>
      opt.id === optionId
        ? { ...opt, values: opt.values.filter((v) => v.id !== valueId) }
        : opt
    );
    const newVariants = generateVariantCombinations(updatedOptions);
    setValues({
      variants: {
        ...variants,
        options: updatedOptions,
        variants: newVariants,
      },
    });
  };

  /**
   * Generate variants from current options
   */
  const handleGenerateVariants = useCallback(() => {
    const newVariants = generateVariantCombinations(options);
    setValues({
      variants: {
        ...variants,
        variants: newVariants,
      },
    });
  }, [options, variants, setValues]);

  /**
   * Update variant field
   */
  const handleUpdateVariant = (
    variantId: string,
    field: keyof CreateProductVariantForm,
    value: string | number | null
  ) => {
    const updatedVariants = variantsList.map((v) =>
      v.id === variantId ? { ...v, [field]: value } : v
    );
    setValues({
      variants: {
        ...variants,
        variants: updatedVariants,
      },
    });
  };

  /**
   * Toggle option expanded state
   */
  const toggleOptionExpanded = (optionId: string) => {
    setExpandedOptions((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(optionId)) {
        newSet.delete(optionId);
      } else {
        newSet.add(optionId);
      }
      return newSet;
    });
  };

  return (
    <div className="space-y-6">

      {/* Choice Cards */}
      <RadioGroup
        value={hasVariants ? "variants" : "simple"}
        onValueChange={(v) => handleToggleVariants(v === "variants")}
        className="grid grid-cols-2 gap-3"
      >
        <RadioGroupItem value="simple" asChild>
          <Item
            layout="horizontal"
            size="md"
            icon={<Package className="h-5 w-5" />}
            iconVariant="primary"
            label="Producto simple"
            description="Un único precio y stock"
            interactive
            hover="primary"
            selected={!hasVariants}
            className={hasVariants ? "opacity-50" : undefined}
          />
        </RadioGroupItem>
        <RadioGroupItem value="variants" asChild>
          <Item
            layout="horizontal"
            size="md"
            icon={<Layers className="h-5 w-5" />}
            iconVariant="primary"
            label="Con variantes"
            description="Talla, color u otras opciones"
            interactive
            hover="primary"
            selected={hasVariants}
            className={!hasVariants ? "opacity-50" : undefined}
          />
        </RadioGroupItem>
      </RadioGroup>

      {/* Simple product fields / Variants section */}
      <AnimatePresence mode="wait">
        {!hasVariants && (
          <motion.div
            key="simple"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="space-y-4"
          >
            <FormProvider {...simpleVariantMethods}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <NumberField
                  name="price"
                  label="Precio"
                  placeholder="0.00"
                  prefix="$"
                  min={0}
                  step={0.01}
                  isRequired
                  autoFocus
                />
                <NumberField
                  name="stock"
                  label="Stock"
                  placeholder="Sin límite"
                  allowDecimals={false}
                  min={0}
                />
              </div>
            </FormProvider>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">SKU</label>
                <Input
                  placeholder="Ej: PROD-001"
                  value={simpleVariant.sku}
                  onChange={(e) =>
                    handleSimpleVariantChange("sku", e.target.value)
                  }
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Código de barras</label>
                <Input
                  placeholder="Ej: 7890123456789"
                  value={simpleVariant.barcode}
                  onChange={(e) =>
                    handleSimpleVariantChange("barcode", e.target.value)
                  }
                />
              </div>
            </div>
          </motion.div>
        )}

        {hasVariants && (
          <motion.div
            key="variants"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="space-y-6"
          >
            {/* Options Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium">Opciones</h3>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    disabled={
                      options.length === 0 ||
                      !options.every((opt) => opt.name.trim() !== "" && opt.values.length > 0)
                    }
                    onClick={handleGenerateVariants}
                  >
                    Generar variantes
                    {options.length > 0 &&
                      options.every((opt) => opt.name.trim() !== "" && opt.values.length > 0) &&
                      ` (${options.reduce((acc, opt) => acc * opt.values.length, 1)})`}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddOption}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Agregar opcion
                  </Button>
                </div>
              </div>

              <AnimatePresence>
                {options.length === 0 && (
                  <motion.p
                    key="empty-options"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="text-center text-sm text-muted-foreground py-4 border rounded-lg"
                  >
                    No hay opciones. Agrega una opcion como &quot;Talla&quot; o &quot;Color&quot;.
                  </motion.p>
                )}
              </AnimatePresence>

              <AnimatePresence initial={false}>
                {options.map((option) => (
                  <motion.div
                    key={option.id}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.15, ease: "easeOut" }}
                  >
                    <Collapsible
                      open={expandedOptions.has(option.id)}
                      onOpenChange={() => toggleOptionExpanded(option.id)}
                    >
                      <div className="border rounded-lg">
                        <CollapsibleTrigger asChild>
                          <div className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50">
                            <div className="flex items-center gap-3">
                              {expandedOptions.has(option.id) ? (
                                <ChevronUp className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                              <span className="font-medium">
                                {option.name || "Nueva opcion"}
                              </span>
                              <span className="text-sm text-muted-foreground">
                                ({option.values.length} valores)
                              </span>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveOption(option.id);
                              }}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </CollapsibleTrigger>

                        <CollapsibleContent>
                          <div className="p-4 pt-0 space-y-4 border-t">
                            {/* Option Name */}
                            <div className="space-y-2">
                              <label className="text-sm font-medium">Nombre de la opcion</label>
                              <Input
                                placeholder="Ej: Talla, Color, Material"
                                value={option.name}
                                onChange={(e) =>
                                  handleUpdateOptionName(option.id, e.target.value)
                                }
                              />
                            </div>

                            {/* Values */}
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <label className="text-sm font-medium">Valores</label>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleAddValue(option.id)}
                                >
                                  <Plus className="h-4 w-4 mr-1" />
                                  Agregar valor
                                </Button>
                              </div>
                              <div className="space-y-2">
                                <AnimatePresence initial={false}>
                                  {option.values.map((value) => (
                                    <motion.div
                                      key={value.id}
                                      initial={{ opacity: 0, height: 0 }}
                                      animate={{ opacity: 1, height: "auto" }}
                                      exit={{ opacity: 0, height: 0 }}
                                      transition={{ duration: 0.15, ease: "easeOut" }}
                                      className="flex items-center gap-2 overflow-hidden"
                                    >
                                      <Input
                                        placeholder="Ej: S, M, L o Rojo, Azul"
                                        value={value.value}
                                        onChange={(e) =>
                                          handleUpdateValue(
                                            option.id,
                                            value.id,
                                            e.target.value
                                          )
                                        }
                                      />
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={() =>
                                          handleRemoveValue(option.id, value.id)
                                        }
                                      >
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                      </Button>
                                    </motion.div>
                                  ))}
                                </AnimatePresence>
                              </div>
                            </div>
                          </div>
                        </CollapsibleContent>
                      </div>
                    </Collapsible>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {/* Variants Table */}
            <AnimatePresence>
              {variantsList.length > 0 && (
                <motion.div
                  key="variants-table"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  className="space-y-4"
                >
                  <h3 className="text-lg font-medium">
                    Variantes ({variantsList.length})
                  </h3>
                  <div className="border rounded-lg overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          <th className="text-left p-3">Variante</th>
                          <th className="text-left p-3">SKU</th>
                          <th className="text-left p-3">Precio</th>
                          <th className="text-left p-3">Stock</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {variantsList.map((variant) => (
                          <tr key={variant.id}>
                            <td className="p-3 font-medium">
                              {variant.attributeCombination}
                            </td>
                            <td className="p-3">
                              <Input
                                className="h-8 w-28"
                                placeholder="SKU"
                                value={variant.sku}
                                onChange={(e) =>
                                  handleUpdateVariant(
                                    variant.id,
                                    "sku",
                                    e.target.value
                                  )
                                }
                              />
                            </td>
                            <td className="p-3">
                              <Input
                                className="h-8 w-24"
                                type="number"
                                placeholder="0"
                                value={variant.price || ""}
                                onChange={(e) =>
                                  handleUpdateVariant(
                                    variant.id,
                                    "price",
                                    parseFloat(e.target.value) || 0
                                  )
                                }
                              />
                            </td>
                            <td className="p-3">
                              <Input
                                className="h-8 w-24"
                                type="number"
                                placeholder="Sin límite"
                                value={variant.stock ?? ""}
                                onChange={(e) =>
                                  handleUpdateVariant(
                                    variant.id,
                                    "stock",
                                    e.target.value
                                      ? parseInt(e.target.value)
                                      : null
                                  )
                                }
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
