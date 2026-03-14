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
import type { ServerResponse } from "@/features/global/types/action-wrapper.types";
import { getInventoryData } from "@/features/products/data/get-inventory.data";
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
import { getStoreBranchesData } from "@/features/stores/data/get-store-branches.data";
import type { Branch } from "@/features/stores/types/branch";

/**
 * Transfer Inventory Dialog Component
 *
 * Allows merchants to transfer product variant stock between branches.
 * Features:
 * - Branch selection (source and destination)
 * - Real-time stock availability display
 * - Quantity input with stepper controls
 * - Form validation (prevents invalid transfers)
 * - Responsive drawer on mobile
 *
 * @example
 * ```tsx
 * <TransferInventoryDialog
 *   variantId="variant-123"
 *   storeId="store-456"
 *   trigger={<Button>Transfer Stock</Button>}
 *   onTransferComplete={() => refetchInventory()}
 * />
 * ```
 */
export function TransferInventoryDialog({
  trigger,
  variantId,
  storeId,
  onTransferComplete,
}: TransferInventoryDialogProps) {
  const t = useTranslations("products.inventory.transfer");
  const tGlobal = useTranslations("global");

  // Dialog state
  const [isOpen, setIsOpen] = useState(false);

  // Data state
  const [branches, setBranches] = useState<Branch[]>([]);
  const [sourceStock, setSourceStock] = useState<number>(0);
  const [isPendingBranches, startBranchTransition] = useTransition();
  const [isPendingStock, startStockTransition] = useTransition();
  const [optimisticStock, setOptimisticStock] = useOptimistic(sourceStock);

  // Form setup
  const { control, watch, reset } = useForm<InventoryTransferInput>({
    resolver: yupResolver(inventoryTransferSchema),
    mode: "onChange",
    defaultValues: {
      sourceBranchId: "",
      destinationBranchId: "",
      quantity: 1,
    },
  });

  const sourceBranchId = watch("sourceBranchId");

  // Fetch branches on mount
  useEffect(() => {
    if (!isOpen) return;

    startBranchTransition(async () => {
      const result = await getStoreBranchesData(storeId);
      setBranches(result);
    });
  }, [storeId, isOpen]);

  // Update stock display when source branch changes
  useEffect(() => {
    if (!sourceBranchId) {
      setSourceStock(0);
      setOptimisticStock(0);
      return;
    }

    startStockTransition(async () => {
      const inventory = await getInventoryData(variantId, sourceBranchId);
      const newStock = inventory?.quantity ?? 0;
      setOptimisticStock(newStock);
      setSourceStock(newStock);
    });
  }, [sourceBranchId, variantId]);

  // Placeholder action (will be replaced in Task 7.4)
  const transferInventoryActionWrapper = async (
    data: InventoryTransferInput
  ): Promise<ServerResponse<unknown>> => {
    // TODO: Replace with actual transferInventoryAction in Task 7.4
    console.log("Transfer request:", {
      sourceBranchId: data.sourceBranchId,
      destinationBranchId: data.destinationBranchId,
      variantId,
      quantity: data.quantity,
    });

    // Mock success response matching ServerResponse type
    return new Promise<ServerResponse<unknown>>((resolve) => {
      setTimeout(() => {
        resolve({
          hasError: false,
          message: "products.inventory.transfer.transferSuccess",
          payload: null,
        });
      }, 1000);
    });
  };

  const handleSuccess = () => {
    setIsOpen(false);
    reset();
    onTransferComplete?.();
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen} responsive="drawer-mobile">
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm">
            <ArrowRightLeft className="size-4" />
            {t("transferButton")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <Form
          resolver={yupResolver(inventoryTransferSchema)}
          formAction={transferInventoryActionWrapper}
          contentButton={t("transferButton")}
          successMessage={t("transferSuccess")}
          loadingMessage={tGlobal("form.loading")}
          onSuccess={handleSuccess}
          className="gap-4"
          submitButton={true}
        >
          {/* Source Branch Selector */}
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
                    <SelectTrigger
                      className={
                        fieldState.invalid ? "border-destructive" : undefined
                      }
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
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Destination Branch Selector */}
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
                    <SelectTrigger
                      className={
                        fieldState.invalid ? "border-destructive" : undefined
                      }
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
                        .filter((branch) => branch.id !== sourceBranchId)
                        .map((branch) => (
                          <SelectItem key={branch.id} value={branch.id}>
                            {branch.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                )}
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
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

          {/* Quantity Input */}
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
