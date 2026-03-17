"use client";

import { yupResolver } from "@hookform/resolvers/yup";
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
import { Form } from "@/features/global/components/form/form";
import { NumberField } from "@/features/global/components/form/number-field";
import { getInventoryAction } from "@/features/products/actions/get-inventory.action";
import { transferInventoryAction } from "@/features/products/actions/transfer-inventory.action";
import { TransferInventoryDialog } from "@/features/products/components/inventory/transfer-inventory-dialog";
import { inventoryTransferSchema } from "@/features/products/schemas/product.schema";
import type { InventoryTransferInput, ProductListItem } from "@/features/products/types";
import { ProductTransferButtonProps } from "@/features/products/types/components";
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
import { getStoreBranchesAction } from "@/features/stores/actions/get-store-branches.action";
import type { Branch } from "@/features/stores/types/branch";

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

  const isControlled = controlledOpen !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = isControlled ? controlledOpen : internalOpen;
  const setIsOpen = (val: boolean) => {
    if (!isControlled) setInternalOpen(val);
    controlledOnOpenChange?.(val);
  };
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [branches, setBranches] = useState<Branch[]>([]);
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
        <DialogHeader>
          <DialogTitle>{tDialog("title")}</DialogTitle>
          <DialogDescription>{tDialog("description")}</DialogDescription>
        </DialogHeader>

        {/* Variant selector */}
        <Field>
          <FieldLabel>
            {tDialog("variantLabel")}
            <span className="ml-0.5 text-red-500">*</span>
          </FieldLabel>
          <Select
            value={selectedVariantId}
            onValueChange={(val) => {
              setSelectedVariantId(val);
              setSourceStock(0);
              reset({ sourceBranchId: "", destinationBranchId: "", quantity: 1 });
            }}
          >
            <SelectTrigger>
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
        </Field>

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
            {/* Source Branch */}
            <Controller
              name="sourceBranchId"
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel>
                    {t("sourceBranch")}
                    <span className="ml-0.5 text-red-500">*</span>
                  </FieldLabel>
                  {isPendingBranches ? (
                    <Skeleton className="h-9 w-full" />
                  ) : (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={branches.length === 0}
                    >
                      <SelectTrigger className={fieldState.invalid ? "border-destructive" : undefined}>
                        <SelectValue
                          placeholder={
                            branches.length === 0
                              ? tGlobal("form.noOptions")
                              : tGlobal("form.selectOption")
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {branches.map((branch) => (
                          <SelectItem key={branch.id} value={branch.id}>
                            {branch.name}
                            {branch.address && (
                              <span className="ml-2 text-xs text-muted-foreground">
                                ({branch.address})
                              </span>
                            )}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            {/* Destination Branch */}
            <Controller
              name="destinationBranchId"
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel>
                    {t("destinationBranch")}
                    <span className="ml-0.5 text-red-500">*</span>
                  </FieldLabel>
                  {isPendingBranches ? (
                    <Skeleton className="h-9 w-full" />
                  ) : (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={!sourceBranchId || branches.length === 0}
                    >
                      <SelectTrigger className={fieldState.invalid ? "border-destructive" : undefined}>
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
                          .map((branch) => (
                            <SelectItem key={branch.id} value={branch.id}>
                              {branch.name}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  )}
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            {/* Stock Display */}
            {sourceBranchId && (
              <div className="rounded-lg border bg-muted/50 p-3">
                {isPendingStock ? (
                  <Skeleton className="h-5 w-32" />
                ) : (
                  <p
                    className={`text-sm font-medium ${
                      optimisticStock > 0
                        ? "text-green-600 dark:text-green-400"
                        : "text-red-600 dark:text-red-400"
                    }`}
                  >
                    {t("availableStock", { count: optimisticStock })}
                  </p>
                )}
              </div>
            )}

            {/* Quantity */}
            <NumberField
              name="quantity"
              label={t("quantity")}
              min={1}
              max={sourceStock > 0 ? sourceStock : undefined}
              step={1}
              allowDecimals={false}
              isRequired={true}
              disabled={!sourceBranchId || sourceStock === 0}
            />
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
