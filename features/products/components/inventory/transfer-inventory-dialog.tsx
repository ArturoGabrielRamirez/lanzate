"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { ArrowRightLeft } from "lucide-react";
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
import { inventoryTransferSchema } from "@/features/products/schemas/product.schema";
import type {
  InventoryTransferInput,
  TransferInventoryDialogProps,
} from "@/features/products/types";
import { Button } from "@/features/shadcn/components/ui/button";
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

export function TransferInventoryDialog({
  trigger,
  variantId,
  storeId,
  onTransferComplete,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: TransferInventoryDialogProps) {
  const t = useTranslations("products.inventory.transfer");
  const tGlobal = useTranslations("global");

  const isControlled = controlledOpen !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = isControlled ? controlledOpen : internalOpen;
  const setIsOpen = (val: boolean) => {
    if (!isControlled) setInternalOpen(val);
    controlledOnOpenChange?.(val);
  };

  // Branch + stock state
  const [branches, setBranches] = useState<Branch[]>([]);
  const [sourceStock, setSourceStock] = useState(0);
  const [isPendingBranches, startBranchTransition] = useTransition();
  const [isPendingStock, startStockTransition] = useTransition();
  const [optimisticStock, setOptimisticStock] = useOptimistic(sourceStock);

  // Single useForm instance — passed to <Form methods={...}> so both share the same form state
  const methods = useForm<InventoryTransferInput>({
    resolver: yupResolver(inventoryTransferSchema),
    mode: "onChange",
    defaultValues: { sourceBranchId: "", destinationBranchId: "", quantity: 1 },
  });
  const { control, watch, reset } = methods;
  const sourceBranchId = watch("sourceBranchId");

  // Fetch branches on dialog open
  useEffect(() => {
    if (!isOpen) return;
    startBranchTransition(async () => {
      const result = await getStoreBranchesAction(storeId);
      if (!result.hasError && result.payload) setBranches(result.payload);
    });
  }, [storeId, isOpen]);

  // Fetch source stock when source branch changes
  useEffect(() => {
    if (!sourceBranchId) {
      startStockTransition(() => { setSourceStock(0); setOptimisticStock(0); });
      return;
    }
    startStockTransition(async () => {
      const result = await getInventoryAction(variantId, sourceBranchId);
      const stock = result.payload?.quantity ?? 0;
      setOptimisticStock(stock);
      setSourceStock(stock);
    });
  }, [sourceBranchId, variantId]);

  const handleSuccess = () => {
    setIsOpen(false);
    reset();
    onTransferComplete?.();
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen} responsive="drawer-mobile">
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
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <Form
          methods={methods}
          formAction={async (data: InventoryTransferInput) => {
            return await transferInventoryAction({ ...data, variantId });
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
                      <SelectValue placeholder={branches.length === 0 ? tGlobal("form.noOptions") : tGlobal("form.selectOption")} />
                    </SelectTrigger>
                    <SelectContent>
                      {branches.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.name}
                          {b.address && <span className="ml-2 text-xs text-muted-foreground">({b.address})</span>}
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
                      <SelectValue placeholder={!sourceBranchId ? t("selectSourceFirst") : tGlobal("form.selectOption")} />
                    </SelectTrigger>
                    <SelectContent>
                      {branches
                        .filter((b) => b.id !== sourceBranchId)
                        .map((b) => (
                          <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                )}
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />

          {/* Available stock */}
          {sourceBranchId && (
            <div className="rounded-lg border bg-muted/50 p-3">
              {isPendingStock ? (
                <Skeleton className="h-5 w-32" />
              ) : (
                <p className={`text-sm font-medium ${optimisticStock > 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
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
      </DialogContent>
    </Dialog>
  );
}
