"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { motion } from "framer-motion";
import { ArrowRight, ArrowRightLeft, Hash } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/features/global/components/dialog/dialog";
import { Form } from "@/features/global/components/form/Form";
import { NumberField } from "@/features/global/components/form/number-field";
import { useReducedMotion } from "@/features/global/hooks/use-reduced-motion";
import { transferInventoryAction } from "@/features/products/actions/transfer-inventory.action";
import { BranchSelectField } from "@/features/products/components/inventory/branch-select-field";
import { StockAvailabilityCard } from "@/features/products/components/inventory/stock-availability-card";
import { TransferConfirmationSummary } from "@/features/products/components/inventory/transfer-confirmation-summary";
import { TransferInventoryDialog } from "@/features/products/components/inventory/transfer-inventory-dialog";
import { useInventoryTransferForm } from "@/features/products/hooks/use-inventory-transfer-form";
import { inventoryTransferSchema } from "@/features/products/schemas/product.schema";
import type { InventoryTransferInput, ProductListItem } from "@/features/products/types";
import { ProductTransferButtonProps } from "@/features/products/types/components";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/features/shadcn/components/ui/select";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * ProductTransferButton
 *
 * Renders a transfer stock dialog for a product row.
 * Supports both uncontrolled (trigger prop) and controlled (open/onOpenChange) modes.
 * - Single variant: delegates to TransferInventoryDialog directly.
 * - Multiple variants: opens a dialog with a variant selector + transfer form.
 */
export function ProductTransferButton({
  product,
  storeId,
  trigger,
  onTransferComplete,
  open,
  onOpenChange,
}: ProductTransferButtonProps) {
  const { variants } = product;

  if (variants.length === 0) {
    return trigger ? <>{trigger}</> : null;
  }

  if (variants.length === 1) {
    return (
      <TransferInventoryDialog
        variantId={variants[0].id}
        storeId={storeId}
        trigger={trigger}
        onTransferComplete={onTransferComplete}
        open={open}
        onOpenChange={onOpenChange}
      />
    );
  }

  return (
    <MultiVariantTransferDialog
      product={product}
      storeId={storeId}
      trigger={trigger}
      onTransferComplete={onTransferComplete}
      open={open}
      onOpenChange={onOpenChange}
    />
  );
}

function MultiVariantTransferDialog({
  product,
  storeId,
  trigger,
  onTransferComplete,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: ProductTransferButtonProps) {
  const t = useTranslations("products.inventory.transfer");
  const tDialog = useTranslations("products.productTransferDialog");
  const tGlobal = useTranslations("global");
  const prefersReducedMotion = useReducedMotion();

  const isControlled = controlledOpen !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = isControlled ? controlledOpen : internalOpen;
  const setIsOpen = (val: boolean) => {
    if (!isControlled) setInternalOpen(val);
    controlledOnOpenChange?.(val);
  };
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");

  const methods = useForm<InventoryTransferInput>({
    resolver: yupResolver(inventoryTransferSchema),
    mode: "onChange",
    defaultValues: {
      sourceBranchId: "",
      destinationBranchId: "",
      quantity: 1,
    },
  });
  const { control, reset } = methods;

  const {
    branches,
    isPendingBranches,
    sourceBranchId,
    destinationBranchId,
    quantity,
    sourceStock,
    optimisticStock,
    isPendingStock,
    isOutOfStock,
  } = useInventoryTransferForm({
    storeId,
    isOpen,
    variantId: selectedVariantId || null,
    methods,
  });

  const getSourceBranchName = () =>
    branches.find((b) => b.id === sourceBranchId)?.name ?? "";
  const getDestinationBranchName = () =>
    branches.find((b) => b.id === destinationBranchId)?.name ?? "";

  // Reset the whole form when the variant selection changes
  useEffect(() => {
    reset({ sourceBranchId: "", destinationBranchId: "", quantity: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVariantId]);

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) {
      setSelectedVariantId("");
      reset();
    }
  };

  const handleSuccess = () => {
    handleOpenChange(false);
    onTransferComplete?.();
  };

  const getVariantLabel = (variant: ProductListItem["variants"][0]) => {
    const attrs = variant.attributeValues
      ?.map((av) => `${av.attribute.name}: ${av.value}`)
      .join(", ");
    return attrs ? `${variant.sku} — ${attrs}` : variant.sku;
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange} responsive="drawer-mobile">
      {!isControlled && trigger && (
        <DialogTrigger asChild>{trigger}</DialogTrigger>
      )}
      <DialogContent size="md">
        <DialogHeader className="border-b bg-linear-to-r from-background via-background to-muted/20 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10">
              <ArrowRightLeft className="size-5 text-primary" />
            </div>
            <div className="flex-1">
              <DialogTitle className="text-xl">{tDialog("title")}</DialogTitle>
              <DialogDescription className="mt-1 leading-relaxed">
                {tDialog("description")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Variant selector */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="flex size-6 items-center justify-center rounded-lg bg-muted/50">
              <ArrowRightLeft className="size-3.5" />
            </div>
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {tDialog("variantLabel")}
            </span>
          </div>
          <Select value={selectedVariantId} onValueChange={setSelectedVariantId}>
            <SelectTrigger
              className={cn(
                "h-11 rounded-xl border-2 transition-all duration-200",
                "hover:border-primary/50 hover:shadow-md",
                "focus:ring-4 focus:ring-primary/10"
              )}
            >
              <SelectValue placeholder={tDialog("selectVariantPlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              {product.variants.map((variant) => (
                <SelectItem key={variant.id} value={variant.id}>
                  {getVariantLabel(variant)}
                  <span className="ml-2 text-xs text-muted-foreground">
                    ({variant.totalStock} uds.)
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedVariantId && (
          <Form
            methods={methods}
            formAction={async (data: InventoryTransferInput) => {
              return await transferInventoryAction({
                ...data,
                variantId: selectedVariantId,
              });
            }}
            contentButton={t("transferButton")}
            successMessage={t("transferSuccess")}
            loadingMessage={tGlobal("form.loading")}
            onSuccess={handleSuccess}
            className="gap-4"
            submitButton={true}
            disabled={isOutOfStock}
          >
            {/* Transfer Direction Section */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="flex size-6 items-center justify-center rounded-lg bg-muted/50">
                  <ArrowRightLeft className="size-3.5" />
                </div>
                <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {t('transferSectionLabel')}
                </span>
              </div>

              {/* Horizontal branch selectors with arrow */}
              <motion.div
                className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_auto_1fr]"
                initial={prefersReducedMotion ? {} : { opacity: 0 }}
                animate={prefersReducedMotion ? {} : { opacity: 1 }}
                transition={{ staggerChildren: 0.1 }}
              >
                {/* Source Branch */}
                <motion.div
                  initial={prefersReducedMotion ? {} : { opacity: 0, x: -20 }}
                  animate={prefersReducedMotion ? {} : { opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 }}
                >
                  <Controller
                    name="sourceBranchId"
                    control={control}
                    render={({ field, fieldState }) => (
                      <BranchSelectField
                        label={t('sourceLabel')}
                        value={field.value}
                        onChange={field.onChange}
                        branches={branches}
                        placeholder={
                          branches.length === 0
                            ? tGlobal("form.noOptions")
                            : tGlobal("form.selectOption")
                        }
                        loading={isPendingBranches}
                        disabled={branches.length === 0}
                        invalid={fieldState.invalid}
                        errorMessage={fieldState.error?.message ? t(fieldState.error.message as Parameters<typeof t>[0]) : undefined}
                        showAddress
                      />
                    )}
                  />
                </motion.div>

                {/* Direction Arrow - visible only on desktop */}
                <motion.div
                  className="hidden h-11 items-center justify-center sm:flex"
                  initial={prefersReducedMotion ? {} : { opacity: 0, scale: 0.8 }}
                  animate={
                    prefersReducedMotion
                      ? {}
                      : {
                          opacity: 1,
                          scale: 1,
                          x: [0, 3, 0],
                        }
                  }
                  transition={{
                    scale: { delay: 0.2 },
                    x: {
                      repeat: Infinity,
                      duration: 2,
                      ease: "easeInOut",
                    },
                  }}
                >
                  <ArrowRight className="size-5 text-primary" />
                </motion.div>

                {/* Destination Branch */}
                <motion.div
                  initial={prefersReducedMotion ? {} : { opacity: 0, x: 20 }}
                  animate={prefersReducedMotion ? {} : { opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 }}
                >
                  <Controller
                    name="destinationBranchId"
                    control={control}
                    render={({ field, fieldState }) => (
                      <BranchSelectField
                        label={t('destinationLabel')}
                        value={field.value}
                        onChange={field.onChange}
                        branches={branches.filter((b) => b.id !== sourceBranchId)}
                        placeholder={
                          !sourceBranchId
                            ? t("selectSourceFirst")
                            : isOutOfStock
                              ? t("noStockInSource")
                              : tGlobal("form.selectOption")
                        }
                        loading={isPendingBranches}
                        disabled={!sourceBranchId || branches.length === 0 || isPendingStock || isOutOfStock}
                        invalid={fieldState.invalid}
                        errorMessage={fieldState.error?.message ? t(fieldState.error.message as Parameters<typeof t>[0]) : undefined}
                      />
                    )}
                  />
                </motion.div>
              </motion.div>
            </div>

            {/* Stock Availability Card */}
            {sourceBranchId && (
              <StockAvailabilityCard stock={optimisticStock} isLoading={isPendingStock} />
            )}

            {/* Quantity */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="flex size-6 items-center justify-center rounded-lg bg-muted/50">
                  <Hash className="size-3.5" />
                </div>
                <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {t('quantitySectionLabel')}
                </span>
              </div>

              <NumberField
                name="quantity"
                label={t("quantity")}
                min={1}
                max={sourceStock > 0 ? sourceStock : undefined}
                step={1}
                allowDecimals={false}
                isRequired={true}
                disabled={!sourceBranchId || isPendingStock || isOutOfStock}
                description={
                  isOutOfStock
                    ? t('noStockDescription')
                    : sourceStock > 0
                      ? `máx. ${sourceStock}`
                      : undefined
                }
                className="[&_input]:h-11 [&_input]:rounded-xl [&_input]:border-2"
                translateError={(key) => t(key as Parameters<typeof t>[0])}
              />
            </div>

            {/* Transfer confirmation summary */}
            {sourceBranchId && destinationBranchId && quantity > 0 && !isOutOfStock && (
              <TransferConfirmationSummary
                quantity={quantity}
                source={getSourceBranchName()}
                destination={getDestinationBranchName()}
              />
            )}
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
