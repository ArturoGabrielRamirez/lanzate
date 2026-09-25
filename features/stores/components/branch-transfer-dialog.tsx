"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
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
import { getStoreInventoryAction } from "@/features/products/actions/get-store-inventory.action";
import { transferInventoryAction } from "@/features/products/actions/transfer-inventory.action";
import { StockAvailabilityCard } from "@/features/products/components/inventory/stock-availability-card";
import { TransferOptionField } from "@/features/products/components/inventory/transfer-option-field";
import { inventoryTransferSchema } from "@/features/products/schemas/product.schema";
import type { InventoryTransferInput, VariantWithInventory } from "@/features/products/types";
import { Field, FieldLabel } from "@/features/shadcn/components/ui/field";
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
import { BranchTransferDialogProps } from "@/features/stores/types/components";

export function BranchTransferDialog({
  branchId,
  branchName,
  storeId,
  trigger,
  onTransferComplete,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: BranchTransferDialogProps) {
  const t = useTranslations("store.branchTransferDialog");
  const tTransfer = useTranslations("products.inventory.transfer");
  const tGlobal = useTranslations("global");

  const isControlled = controlledOpen !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = isControlled ? controlledOpen : internalOpen;
  const setIsOpen = (val: boolean) => {
    if (!isControlled) setInternalOpen(val);
    controlledOnOpenChange?.(val);
  };

  const [variants, setVariants] = useState<VariantWithInventory[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [sourceStock, setSourceStock] = useState(0);
  const [isPendingData, startDataTransition] = useTransition();

  // Single useForm instance — passed to <Form methods={...}> so both share the same form state
  const methods = useForm<InventoryTransferInput>({
    resolver: yupResolver(inventoryTransferSchema),
    mode: "onChange",
    defaultValues: { sourceBranchId: branchId, destinationBranchId: "", quantity: 1 },
  });
  const { control, watch, reset } = methods;
  const destinationBranchId = watch("destinationBranchId");

  // Fetch inventory and branches when dialog opens
  useEffect(() => {
    if (!isOpen) return;
    startDataTransition(async () => {
      const [inventoryResult, branchesResult] = await Promise.all([
        getStoreInventoryAction(storeId),
        getStoreBranchesAction(storeId),
      ]);
      if (!inventoryResult.hasError && inventoryResult.payload) {
        const withStock = inventoryResult.payload.variants.filter((v) =>
          v.inventory.some((inv) => inv.branchId === branchId && inv.quantity > 0)
        ) as unknown as VariantWithInventory[];
        setVariants(withStock);
      }
      if (!branchesResult.hasError && branchesResult.payload) {
        setBranches(branchesResult.payload.filter((b) => b.id !== branchId));
      }
    });
  }, [storeId, branchId, isOpen]);

  // Update source stock when selected variant changes
  useEffect(() => {
    if (!selectedVariantId) {
      setSourceStock(0);
      return;
    }
    const variant = variants.find((v) => v.id === selectedVariantId);
    const stock = variant?.inventory.find((inv) => inv.branchId === branchId)?.quantity ?? 0;
    setSourceStock(stock);
  }, [selectedVariantId, variants, branchId]);

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) {
      setSelectedVariantId("");
      setSourceStock(0);
      reset({ sourceBranchId: branchId, destinationBranchId: "", quantity: 1 });
    }
  };

  const handleSuccess = () => {
    handleOpenChange(false);
    onTransferComplete?.();
  };

  const getVariantLabel = (v: VariantWithInventory) => {
    const stock = v.inventory.find((inv) => inv.branchId === branchId)?.quantity ?? 0;
    return `${v.product.name}${v.sku ? ` — ${v.sku}` : ""} (${stock} uds.)`;
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange} responsive="drawer-mobile">
      {!isControlled && trigger && (
        <DialogTrigger asChild>{trigger}</DialogTrigger>
      )}
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t("title", { branchName })}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        {/* Variant selector — outside Form, not part of the transfer schema */}
        <Field>
          <FieldLabel>
            {t("variantLabel")}
            <span className="ml-0.5 text-red-500">*</span>
          </FieldLabel>
          {isPendingData ? (
            <Skeleton className="h-9 w-full" />
          ) : variants.length === 0 ? (
            <p className="text-sm text-muted-foreground py-2">{t("noVariantsWithStock")}</p>
          ) : (
            <Select
              value={selectedVariantId}
              onValueChange={(val) => {
                setSelectedVariantId(val);
                reset({ sourceBranchId: branchId, destinationBranchId: "", quantity: 1 });
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("selectVariantPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {variants.map((v) => (
                  <SelectItem key={v.id} value={v.id}>{getVariantLabel(v)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>

        {selectedVariantId && (
          <Form
            methods={methods}
            formAction={async (data: InventoryTransferInput) => {
              return await transferInventoryAction({ ...data, variantId: selectedVariantId });
            }}
            contentButton={t("transfer")}
            successMessage={t("transferSuccess")}
            loadingMessage={tGlobal("form.loading")}
            onSuccess={handleSuccess}
            className="gap-4"
            submitButton={true}
          >
            {/* Available stock at the fixed source branch */}
            <StockAvailabilityCard stock={sourceStock} isLoading={isPendingData} />

            {/* Destination Branch */}
            <Controller
              name="destinationBranchId"
              control={control}
              render={({ field, fieldState }) => (
                <TransferOptionField
                  label={t("destinationBranch")}
                  value={field.value}
                  onChange={field.onChange}
                  options={branches.map((b) => ({ id: b.id, label: b.name }))}
                  placeholder={branches.length === 0 ? tGlobal("form.noOptions") : tGlobal("form.selectOption")}
                  disabled={branches.length === 0}
                  invalid={fieldState.invalid}
                  errorMessage={fieldState.error?.message ? tTransfer(fieldState.error.message as Parameters<typeof tTransfer>[0]) : undefined}
                />
              )}
            />

            {/* Quantity */}
            <NumberField
              name="quantity"
              label={t("quantity")}
              min={1}
              max={sourceStock > 0 ? sourceStock : undefined}
              step={1}
              allowDecimals={false}
              isRequired={true}
              disabled={!destinationBranchId || sourceStock === 0}
              translateError={(key) => tTransfer(key as Parameters<typeof tTransfer>[0])}
            />
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
