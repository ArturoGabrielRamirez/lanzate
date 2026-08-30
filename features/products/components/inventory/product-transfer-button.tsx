"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  AlertCircle,
  Package2,
  Hash,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition, useOptimistic } from "react";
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
import { getInventoryAction } from "@/features/products/actions/get-inventory.action";
import { transferInventoryAction } from "@/features/products/actions/transfer-inventory.action";
import { TransferInventoryDialog } from "@/features/products/components/inventory/transfer-inventory-dialog";
import { inventoryTransferSchema } from "@/features/products/schemas/product.schema";
import type { InventoryTransferInput, ProductListItem } from "@/features/products/types";
import { ProductTransferButtonProps } from "@/features/products/types/components";
import { Badge } from "@/features/shadcn/components/ui/badge";
import {
  Field,
  FieldError,
  FieldLabel,
} from "@/features/shadcn/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/features/shadcn/components/ui/select";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";
import { cn } from "@/features/shadcn/utils/cn";
import { getStoreBranchesAction } from "@/features/stores/actions/get-store-branches.action";
import type { SerializedBranch } from "@/features/stores/types/branch";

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
  const [branches, setBranches] = useState<SerializedBranch[]>([]);
  const [sourceStock, setSourceStock] = useState<number>(0);
  const [isPendingBranches, startBranchTransition] = useTransition();
  const [isPendingStock, startStockTransition] = useTransition();
  const [optimisticStock, setOptimisticStock] = useOptimistic(sourceStock);

  const methods = useForm<InventoryTransferInput>({
    resolver: yupResolver(inventoryTransferSchema),
    mode: "onChange",
    defaultValues: {
      sourceBranchId: "",
      destinationBranchId: "",
      quantity: 1,
    },
  });
  const { control, watch, reset } = methods;

  const sourceBranchId = watch("sourceBranchId");
  const destinationBranchId = watch("destinationBranchId");
  const quantity = watch("quantity");

  const getSourceBranchName = () =>
    branches.find((b) => b.id === sourceBranchId)?.name ?? "";
  const getDestinationBranchName = () =>
    branches.find((b) => b.id === destinationBranchId)?.name ?? "";

  // Fetch branches when dialog opens
  useEffect(() => {
    if (!isOpen) return;
    startBranchTransition(async () => {
      const result = await getStoreBranchesAction(storeId);
      if (!result.hasError && result.payload) {
        setBranches(result.payload);
      }
    });
  }, [storeId, isOpen]);

  // Update stock when source branch or variant changes
  useEffect(() => {
    if (!sourceBranchId || !selectedVariantId) {
      startStockTransition(() => {
        setSourceStock(0);
        setOptimisticStock(0);
      });
      return;
    }
    startStockTransition(async () => {
      const result = await getInventoryAction(selectedVariantId, sourceBranchId);
      const newStock = result.payload?.quantity ?? 0;
      setOptimisticStock(newStock);
      setSourceStock(newStock);
    });
  }, [sourceBranchId, selectedVariantId]);

  // Reset destination if it matches new source
  useEffect(() => {
    const currentDestination = methods.getValues("destinationBranchId");
    if (currentDestination && currentDestination === sourceBranchId) {
      methods.setValue("destinationBranchId", "", { shouldValidate: true });
    }
  }, [sourceBranchId, methods]);

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) {
      setSelectedVariantId("");
      setSourceStock(0);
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
          <Select
            value={selectedVariantId}
            onValueChange={(val) => {
              setSelectedVariantId(val);
              setSourceStock(0);
              reset({ sourceBranchId: "", destinationBranchId: "", quantity: 1 });
            }}
          >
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
          >
            {/* Transfer Direction Section */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="flex size-6 items-center justify-center rounded-lg bg-muted/50">
                  <ArrowRightLeft className="size-3.5" />
                </div>
                <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Transferencia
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
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-xs font-semibold uppercase tracking-wide">
                          Origen
                        </FieldLabel>
                        {isPendingBranches ? (
                          <Skeleton className="h-11 w-full rounded-xl" />
                        ) : (
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                            disabled={branches.length === 0}
                          >
                            <SelectTrigger
                              className={cn(
                                "h-11 rounded-xl border-2 transition-all duration-200",
                                "hover:border-primary/50 hover:shadow-md",
                                "focus:ring-4 focus:ring-primary/10",
                                fieldState.invalid && "border-destructive"
                              )}
                            >
                              <SelectValue
                                placeholder={
                                  branches.length === 0
                                    ? tGlobal("form.noOptions")
                                    : tGlobal("form.selectOption")
                                }
                              />
                            </SelectTrigger>
                            <SelectContent>
                              {branches.map((b) => (
                                <SelectItem key={b.id} value={b.id}>
                                  {b.name}
                                  {b.address && (
                                    <span className="ml-2 text-xs text-muted-foreground">
                                      ({b.address})
                                    </span>
                                  )}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                        {fieldState.invalid && (
                          <FieldError errors={[{ message: fieldState.error?.message ? t(fieldState.error.message as Parameters<typeof t>[0]) : undefined }]} />
                        )}
                      </Field>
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
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-xs font-semibold uppercase tracking-wide">
                          Destino
                        </FieldLabel>
                        {isPendingBranches ? (
                          <Skeleton className="h-11 w-full rounded-xl" />
                        ) : (
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                            disabled={!sourceBranchId || branches.length === 0}
                          >
                            <SelectTrigger
                              className={cn(
                                "h-11 rounded-xl border-2 transition-all duration-200",
                                "hover:border-primary/50 hover:shadow-md",
                                "focus:ring-4 focus:ring-primary/10",
                                fieldState.invalid && "border-destructive"
                              )}
                            >
                              <SelectValue
                                placeholder={
                                  !sourceBranchId
                                    ? t("selectSourceFirst")
                                    : tGlobal("form.selectOption")
                                }
                              />
                            </SelectTrigger>
                            <SelectContent>
                              {branches
                                .filter((b) => b.id !== sourceBranchId)
                                .map((b) => (
                                  <SelectItem key={b.id} value={b.id}>
                                    {b.name}
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        )}
                        {fieldState.invalid && (
                          <FieldError errors={[{ message: fieldState.error?.message ? t(fieldState.error.message as Parameters<typeof t>[0]) : undefined }]} />
                        )}
                      </Field>
                    )}
                  />
                </motion.div>
              </motion.div>
            </div>

            {/* Stock Availability Card */}
            {sourceBranchId && (
              <motion.div
                initial={prefersReducedMotion ? {} : { opacity: 0, height: 0 }}
                animate={prefersReducedMotion ? {} : { opacity: 1, height: "auto" }}
                exit={prefersReducedMotion ? {} : { opacity: 0, height: 0 }}
                className={cn(
                  "overflow-hidden rounded-xl border-2 p-4 transition-all duration-300",
                  optimisticStock > 0
                    ? "border-emerald-200 bg-linear-to-br from-emerald-50/50 to-emerald-100/30 dark:border-emerald-900/50 dark:from-emerald-950/20 dark:to-emerald-900/10"
                    : "border-amber-200 bg-linear-to-br from-amber-50/50 to-amber-100/30 dark:border-amber-900/50 dark:from-amber-950/20 dark:to-amber-900/10"
                )}
              >
                {isPendingStock ? (
                  <div className="flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-xl bg-muted/50">
                      <Package2 className="size-5 animate-spin text-muted-foreground" />
                    </div>
                    <Skeleton className="h-6 w-32" />
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "flex size-10 items-center justify-center rounded-xl",
                          optimisticStock > 0
                            ? "bg-emerald-500 text-white"
                            : "border-2 border-amber-500 bg-transparent text-amber-600 dark:text-amber-400"
                        )}
                      >
                        {optimisticStock > 0 ? (
                          <CheckCircle2 className="size-5" />
                        ) : (
                          <AlertCircle className="size-5" />
                        )}
                      </div>

                      <div>
                        <motion.p
                          key={optimisticStock}
                          initial={prefersReducedMotion ? {} : { scale: 1.2, opacity: 0 }}
                          animate={prefersReducedMotion ? {} : { scale: 1, opacity: 1 }}
                          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                          className={cn(
                            "text-2xl font-bold tabular-nums leading-none",
                            optimisticStock > 0
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-amber-700 dark:text-amber-400"
                          )}
                        >
                          {optimisticStock}
                        </motion.p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {optimisticStock === 1 ? "unidad" : "unidades"}
                        </p>
                      </div>
                    </div>

                    <Badge
                      variant={optimisticStock > 0 ? "default" : "outline"}
                      className={cn(
                        optimisticStock > 0
                          ? "bg-emerald-500 text-white hover:bg-emerald-600"
                          : "border-2 border-amber-500 text-amber-700 dark:text-amber-400"
                      )}
                    >
                      {optimisticStock > 0 ? "Disponible" : "Sin stock"}
                    </Badge>
                  </div>
                )}
              </motion.div>
            )}

            {/* Quantity */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="flex size-6 items-center justify-center rounded-lg bg-muted/50">
                  <Hash className="size-3.5" />
                </div>
                <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Cantidad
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
                disabled={!sourceBranchId || sourceStock === 0}
                description={sourceStock > 0 ? `máx. ${sourceStock}` : undefined}
                className="[&_input]:h-11 [&_input]:rounded-xl [&_input]:border-2"
                translateError={(key) => t(key as Parameters<typeof t>[0])}
              />
            </div>

            {/* Transfer confirmation summary */}
            {sourceBranchId && destinationBranchId && quantity > 0 && (
              <motion.div
                initial={prefersReducedMotion ? {} : { opacity: 0, y: -10 }}
                animate={prefersReducedMotion ? {} : { opacity: 1, y: 0 }}
                className="rounded-lg border-2 border-primary/20 bg-linear-to-br from-primary/5 to-primary/10 p-3.5"
                role="status"
                aria-live="polite"
                aria-atomic="true"
              >
                <p className="text-sm leading-relaxed">
                  Se {quantity === 1 ? "moverá" : "moverán"}{" "}
                  <span className="font-semibold text-primary">{quantity}</span>{" "}
                  {quantity === 1 ? "unidad" : "unidades"} de{" "}
                  <span className="font-semibold">{getSourceBranchName()}</span> a{" "}
                  <span className="font-semibold">{getDestinationBranchName()}</span>
                </p>
              </motion.div>
            )}
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
