"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { motion } from "framer-motion";
import { ArrowRight, ArrowRightLeft, Hash, Package } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/features/global/components/dialog/dialog";
import { DialogFormFooter } from "@/features/global/components/dialog/dialog-form-footer";
import { Form } from "@/features/global/components/form/Form";
import { NumberField } from "@/features/global/components/form/number-field";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { useReducedMotion } from "@/features/global/hooks/use-reduced-motion";
import { getStoreInventoryAction } from "@/features/products/actions/get-store-inventory.action";
import { transferInventoryAction } from "@/features/products/actions/transfer-inventory.action";
import { StockAvailabilityCard } from "@/features/products/components/inventory/stock-availability-card";
import { TransferConfirmationSummary } from "@/features/products/components/inventory/transfer-confirmation-summary";
import type { TransferOption } from "@/features/products/components/inventory/transfer-option-field";
import { TransferOptionField } from "@/features/products/components/inventory/transfer-option-field";
import { useInventoryTransferForm } from "@/features/products/hooks/use-inventory-transfer-form";
import { inventoryTransferSchema } from "@/features/products/schemas/product.schema";
import type {
  InventoryTransferInput,
  ProductListItem,
  VariantWithInventory,
} from "@/features/products/types";
import { Button } from "@/features/shadcn/components/ui/button";

/**
 * What the dialog was opened from. Whichever dimension is named here (the
 * variant, or the source branch) is fixed and rendered as a locked field —
 * everything else stays an interactive picker.
 */
export type TransferStockContext =
  | { type: "variant"; variantId: string; variantLabel: string; defaultSourceBranchId?: string }
  | { type: "product"; product: ProductListItem }
  | { type: "branch"; branchId: string; branchName: string };

interface TransferStockDialogProps {
  storeId: string;
  context: TransferStockContext;
  /** Custom trigger button (uncontrolled mode) */
  trigger?: React.ReactNode;
  onTransferComplete?: () => void;
  /** Controlled open state — when provided, DialogTrigger is not rendered */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function formatProductVariantLabel(variant: ProductListItem["variants"][number]): string {
  const attrs = variant.attributeValues
    ?.map((av) => `${av.attribute.name}: ${av.value}`)
    .join(", ");
  return attrs ? `${variant.sku} — ${attrs}` : variant.sku;
}

function formatBranchVariantLabel(variant: VariantWithInventory): string {
  return variant.sku ? `${variant.product.name} — ${variant.sku}` : variant.product.name;
}

/**
 * TransferStockDialog
 *
 * Single stock-transfer form for every entry point in the app (variant
 * detail, product row, branch card). What's fixed vs pickable is decided by
 * `context` — the variant and/or source branch render as a locked field
 * when the entry point already determines them, keeping the same layout in
 * every case instead of three diverging dialogs.
 */
export function TransferStockDialog({
  storeId,
  context,
  trigger,
  onTransferComplete,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: TransferStockDialogProps) {
  const t = useTranslations("products.inventory.transfer");
  const tGlobal = useTranslations("global");
  const prefersReducedMotion = useReducedMotion();

  const isControlled = controlledOpen !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = isControlled ? controlledOpen : internalOpen;
  const setIsOpen = (val: boolean) => {
    if (!isControlled) setInternalOpen(val);
    controlledOnOpenChange?.(val);
  };

  // --- Variant: fixed by context, or picked from a list ---
  const fixedVariant =
    context.type === "variant"
      ? { id: context.variantId, label: context.variantLabel }
      : context.type === "product" && context.product.variants.length === 1
        ? { id: context.product.variants[0].id, label: context.product.variants[0].sku }
        : null;

  const [pickedVariantId, setPickedVariantId] = useState("");
  const selectedVariantId = fixedVariant?.id ?? pickedVariantId;

  // --- Source branch: fixed when opened from a branch card ---
  const fixedSourceBranchId = context.type === "branch" ? context.branchId : null;
  const defaultSourceBranchId =
    context.type === "variant" ? context.defaultSourceBranchId ?? "" : fixedSourceBranchId ?? "";

  const methods = useForm<InventoryTransferInput>({
    resolver: yupResolver(inventoryTransferSchema),
    mode: "onChange",
    defaultValues: { sourceBranchId: defaultSourceBranchId, destinationBranchId: "", quantity: 1 },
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
  } = useInventoryTransferForm({ storeId, isOpen, variantId: selectedVariantId || null, methods });

  // Branch context only: which variants actually have stock at the fixed source branch
  const [branchVariants, setBranchVariants] = useState<VariantWithInventory[]>([]);
  const [isPendingBranchVariants, startBranchVariantsTransition] = useTransition();
  useEffect(() => {
    if (!isOpen || !fixedSourceBranchId) return;
    startBranchVariantsTransition(async () => {
      const result = await getStoreInventoryAction(storeId);
      if (!result.hasError && result.payload) {
        const withStock = result.payload.variants.filter((v) =>
          v.inventory.some((inv) => inv.branchId === fixedSourceBranchId && inv.quantity > 0)
        ) as unknown as VariantWithInventory[];
        setBranchVariants(withStock);
      }
    });
  }, [isOpen, fixedSourceBranchId, storeId]);

  // Picking a different variant invalidates whatever source/destination/quantity was chosen for the previous one
  useEffect(() => {
    if (fixedVariant) return;
    reset({ sourceBranchId: defaultSourceBranchId, destinationBranchId: "", quantity: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickedVariantId]);

  const getSourceBranchName = () => branches.find((b) => b.id === sourceBranchId)?.name ?? "";
  const getDestinationBranchName = () => branches.find((b) => b.id === destinationBranchId)?.name ?? "";

  const handleOpenChange = (nextOpen: boolean) => {
    setIsOpen(nextOpen);
    if (!nextOpen) {
      setPickedVariantId("");
      reset({ sourceBranchId: defaultSourceBranchId, destinationBranchId: "", quantity: 1 });
    }
  };

  const handleSuccess = () => {
    handleOpenChange(false);
    onTransferComplete?.();
  };

  const variantOptions: TransferOption[] =
    context.type === "product"
      ? context.product.variants.map((variant) => ({
          id: variant.id,
          label: formatProductVariantLabel(variant),
          hint: `${variant.totalStock} uds.`,
        }))
      : context.type === "branch"
        ? branchVariants.map((variant) => ({
            id: variant.id,
            label: formatBranchVariantLabel(variant),
            hint: `${variant.inventory.find((inv) => inv.branchId === context.branchId)?.quantity ?? 0} uds.`,
          }))
        : [];

  const dialogTitle =
    context.type === "branch" ? t("titleFromBranch", { branchName: context.branchName }) : t("title");

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange} responsive="drawer-mobile">
      {!isControlled && (
        <DialogTrigger asChild>
          {trigger || (
            <Button variant="outline" size="sm">
              <ArrowRightLeft className="size-4" />
              {t("transferButton")}
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent size="md">
        <DialogHeader className="border-b bg-linear-to-r from-background via-background to-muted/20 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10">
              <ArrowRightLeft className="size-5 text-primary" />
            </div>
            <div className="flex-1">
              <DialogTitle className="text-xl">{dialogTitle}</DialogTitle>
              <DialogDescription className="mt-1 leading-relaxed">
                {t("description")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <DialogBody>

          {/* What to transfer */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="flex size-6 items-center justify-center rounded-lg bg-muted/50">
                <Package className="size-3.5" />
              </div>
              <Typography as="span" variant="eyebrow" weight="medium" className="text-xs">
                {t("variantSectionLabel")}
              </Typography>
            </div>
            <TransferOptionField
              label={t("variantLabel")}
              value={fixedVariant ? fixedVariant.id : pickedVariantId}
              onChange={setPickedVariantId}
              options={variantOptions}
              placeholder={t("selectVariantPlaceholder")}
              loading={context.type === "branch" ? isPendingBranchVariants : false}
              disabled={context.type === "branch" && variantOptions.length === 0}
              lockedLabel={fixedVariant?.label}
              showHint
            />
            {context.type === "branch" &&
              !isPendingBranchVariants &&
              variantOptions.length === 0 && (
                <p className="text-sm text-muted-foreground">{t("noVariantsWithStock")}</p>
              )}
          </div>

          {selectedVariantId && (
            <Form
              methods={methods}
              formAction={async (data: InventoryTransferInput) => {
                return await transferInventoryAction({ ...data, variantId: selectedVariantId });
              }}
              contentButton={t("transferButton")}
              footer="dialog"
              submitAction="confirm"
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
                  <Typography as="span" variant="eyebrow" weight="medium" className="text-xs">
                    {t("transferSectionLabel")}
                  </Typography>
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
                    className="min-w-0"
                    initial={prefersReducedMotion ? {} : { opacity: 0, x: -20 }}
                    animate={prefersReducedMotion ? {} : { opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 }}
                  >
                    {fixedSourceBranchId ? (
                      <TransferOptionField
                        label={t("sourceLabel")}
                        lockedLabel={context.type === "branch" ? context.branchName : ""}
                      />
                    ) : (
                      <Controller
                        name="sourceBranchId"
                        control={control}
                        render={({ field, fieldState }) => (
                          <TransferOptionField
                            label={t("sourceLabel")}
                            value={field.value}
                            onChange={field.onChange}
                            options={branches.map((b) => ({ id: b.id, label: b.name, hint: b.address ?? undefined }))}
                            placeholder={branches.length === 0 ? tGlobal("form.noOptions") : tGlobal("form.selectOption")}
                            loading={isPendingBranches}
                            disabled={branches.length === 0}
                            invalid={fieldState.invalid}
                            errorMessage={fieldState.error?.message ? t(fieldState.error.message as Parameters<typeof t>[0]) : undefined}
                            showHint
                          />
                        )}
                      />
                    )}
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
                          x: [0, 3, 0], // Pulse animation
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
                    className="min-w-0"
                    initial={prefersReducedMotion ? {} : { opacity: 0, x: 20 }}
                    animate={prefersReducedMotion ? {} : { opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 }}
                  >
                    <Controller
                      name="destinationBranchId"
                      control={control}
                      render={({ field, fieldState }) => (
                        <TransferOptionField
                          label={t("destinationLabel")}
                          value={field.value}
                          onChange={field.onChange}
                          options={branches
                            .filter((b) => b.id !== sourceBranchId)
                            .map((b) => ({ id: b.id, label: b.name }))}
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

              {/* Stock Availability Card - Attached to source field */}
              {sourceBranchId && (
                <StockAvailabilityCard stock={optimisticStock} isLoading={isPendingStock} />
              )}

              {/* Quantity with section header */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="flex size-6 items-center justify-center rounded-lg bg-muted/50">
                    <Hash className="size-3.5" />
                  </div>
                  <Typography as="span" variant="eyebrow" weight="medium" className="text-xs">
                    {t("quantitySectionLabel")}
                  </Typography>
                </div>

                <NumberField
                  name="quantity"
                  showStepper
                  label={t("quantity")}
                  min={1}
                  max={sourceStock > 0 ? sourceStock : undefined}
                  step={1}
                  allowDecimals={false}
                  isRequired={true}
                  disabled={!sourceBranchId || isPendingStock || isOutOfStock}
                  translateError={(key) => t(key as Parameters<typeof t>[0])}
                  description={
                    isOutOfStock
                      ? t("noStockDescription")
                      : sourceStock > 0
                        ? `máx. ${sourceStock}`
                        : undefined
                  }
                  className="[&_input]:h-11 [&_input]:rounded-xl [&_input]:border-2"
                />
              </div>

              {/* Transfer confirmation summary */}
              {sourceBranchId &&
                destinationBranchId &&
                quantity > 0 &&
                !isOutOfStock && (
                  <TransferConfirmationSummary
                    quantity={quantity}
                    source={getSourceBranchName()}
                    destination={getDestinationBranchName()}
                  />
                )}
            </Form>
          )}
          {/* Until a variant is picked there is no form yet: the same footer, with the transfer disabled */}
          {!selectedVariantId && (
            <DialogFormFooter submit="confirm" submitLabel={t("transferButton")} submitDisabled onSubmit={() => {}} />
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
