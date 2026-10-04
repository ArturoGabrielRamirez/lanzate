"use client";

import { AnimatePresence, motion } from "motion/react";
import { CalendarClock, CalendarDays, Hash, Package, Sparkles, Tag, Star, Megaphone, Boxes } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { NumberField } from "@/features/global/components/form/number-field";
import { Item } from "@/features/global/components/item/item";
import { useStepValidation } from "@/features/global/multi-step-form/hooks";
import { useCreateProductContext } from "@/features/products/hooks";
import type { InitialBatchFormData } from "@/features/products/types";
import { Input } from "@/features/shadcn/components/ui/input";
import { Label } from "@/features/shadcn/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/features/shadcn/components/ui/select";
import { getBranchesAction } from "@/features/stores/actions/get-branches.action";

/**
 * ConfigurationsStep - Step 5 of product creation
 *
 * Handles product configuration flags and optional initial expiry batch.
 */
export function ConfigurationsStep({ storeId }: { storeId?: string }) {
  const t = useTranslations("products.create.steps.configurations");
  const { values, setValues, setStepValid } = useCreateProductContext();
  const { configurations } = values;
  const {
    trackInventory,
    isFeatured,
    isNew,
    isOnSale,
    allowPromotions,
    tracksExpiry,
    initialBatch,
  } = configurations;

  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);

  // Step is always valid (all settings have defaults)
  useStepValidation(true, 5, setStepValid);

  // Fetch branches when tracksExpiry is toggled on and storeId is available
  useEffect(() => {
    if (!tracksExpiry || !storeId || branches.length > 0) return;
    getBranchesAction({ storeId, page: 1, pageSize: 100 }).then((result) => {
      if (!result.hasError && result.payload) {
        const list = (result.payload as { data: { id: string; name: string }[] }).data ?? [];
        setBranches(list);
        if (list.length === 1 && !initialBatch?.branchId) {
          updateInitialBatch({ branchId: list[0].id });
        }
      } else {
        toast.error(t("branchLoadError"));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracksExpiry, storeId]);

  const handleConfigChange = (
    field: keyof typeof configurations,
    value: boolean
  ) => {
    setValues({
      configurations: {
        ...configurations,
        [field]: value,
        // Reset initialBatch when tracksExpiry is toggled off
        ...(field === "tracksExpiry" && !value ? { initialBatch: null } : {}),
      },
    });
  };

  const updateInitialBatch = (patch: Partial<InitialBatchFormData>) => {
    setValues({
      configurations: {
        ...configurations,
        initialBatch: {
          quantity: null,
          expiryDate: null,
          batchCode: null,
          branchId: null,
          ...configurations.initialBatch,
          ...patch,
        },
      },
    });
  };

  return (
    <div className="space-y-6 p-4">

      <div className="grid grid-cols-2 gap-3">
        <Item
          layout="horizontal"
          size="md"
          icon={<Package className="h-5 w-5" />}
          iconVariant="primary"
          label={t("inventoryLabel")}
          description={t("inventoryDescription")}
          interactive
          hover="primary"
          selected={trackInventory}
          onClick={() => handleConfigChange("trackInventory", !trackInventory)}
        />
        <Item
          layout="horizontal"
          size="md"
          icon={<Star className="h-5 w-5" />}
          iconVariant="primary"
          label={t("featuredLabel")}
          description={t("featuredDescription")}
          interactive
          hover="primary"
          selected={isFeatured}
          onClick={() => handleConfigChange("isFeatured", !isFeatured)}
        />
        <Item
          layout="horizontal"
          size="md"
          icon={<Sparkles className="h-5 w-5" />}
          iconVariant="primary"
          label={t("isNewLabel")}
          description={t("isNewDescription")}
          interactive
          hover="primary"
          selected={isNew}
          onClick={() => handleConfigChange("isNew", !isNew)}
        />
        <Item
          layout="horizontal"
          size="md"
          icon={<Tag className="h-5 w-5" />}
          iconVariant="primary"
          label={t("onSaleLabel")}
          description={t("onSaleDescription")}
          interactive
          hover="primary"
          selected={isOnSale}
          onClick={() => handleConfigChange("isOnSale", !isOnSale)}
        />
        <Item
          layout="horizontal"
          size="md"
          icon={<Megaphone className="h-5 w-5" />}
          iconVariant="primary"
          label={t("allowPromotionsLabel")}
          description={t("allowPromotionsDescription")}
          interactive
          hover="primary"
          selected={allowPromotions}
          onClick={() => handleConfigChange("allowPromotions", !allowPromotions)}
        />
        <Item
          layout="horizontal"
          size="md"
          icon={<CalendarClock className="h-5 w-5" />}
          iconVariant="primary"
          label={t("tracksExpiryLabel")}
          description={t("tracksExpiryDescription")}
          interactive
          hover="primary"
          selected={tracksExpiry}
          onClick={() => handleConfigChange("tracksExpiry", !tracksExpiry)}
        />
      </div>

      {/* Initial batch section — shown when expiry tracking is enabled */}
      <AnimatePresence>
        {tracksExpiry && (
          <motion.div
            key="initial-batch"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="border rounded-lg p-4 space-y-4">
              <p className="text-sm font-medium">{t("initialBatchTitle")}</p>
              <p className="text-xs text-muted-foreground">{t("initialBatchDescription")}</p>

              <div className="grid grid-cols-2 gap-3">
                {/* Branch selector */}
                <div className="space-y-1.5">
                  <Label className="text-sm">{t("initialBatchBranchLabel")}</Label>
                  <Select
                    value={initialBatch?.branchId ?? ""}
                    onValueChange={(val) => updateInitialBatch({ branchId: val })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("initialBatchBranchPlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      {branches.map((b) => (
                        <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Quantity */}
                <NumberField
                  value={initialBatch?.quantity}
                  controlledOnChange={(val) => updateInitialBatch({ quantity: val })}
                  label={t("initialBatchQuantityLabel")}
                  placeholder="0"
                  prefix={<Boxes className="h-4 w-4" />}
                  allowDecimals={false}
                  min={1}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Expiry date */}
                <div className="space-y-1.5">
                  <Label className="text-sm">{t("initialBatchExpiryLabel")}</Label>
                  <div className="relative">
                    <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <Input
                      type="date"
                      className="pl-9"
                      value={initialBatch?.expiryDate ?? ""}
                      onChange={(e) => updateInitialBatch({ expiryDate: e.target.value || null })}
                    />
                  </div>
                </div>

                {/* Batch code (optional) */}
                <div className="space-y-1.5">
                  <Label className="text-sm">{t("initialBatchCodeLabel")}</Label>
                  <div className="relative">
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <Input
                      className="pl-9"
                      placeholder={t("initialBatchCodePlaceholder")}
                      value={initialBatch?.batchCode ?? ""}
                      onChange={(e) => updateInitialBatch({ batchCode: e.target.value || null })}
                    />
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
