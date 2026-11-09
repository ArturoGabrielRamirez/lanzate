"use client";

import { Minus, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/features/global/components/button/button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import { SelectField } from "@/features/global/components/form/select-field";
import { ToggleGroup } from "@/features/global/components/toggle-group/toggle-group";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { adjustInventoryAction } from "@/features/products/actions/adjust-inventory.action";
import { getVariantReservedAtBranchAction } from "@/features/products/actions/get-variant-reserved-at-branch.action";
import {
  INVENTORY_ADJUST_MAX_UNITS,
  PRODUCT_ERROR_MESSAGES,
  STOCK_ADJUSTMENT_DEFAULT_REASON,
  STOCK_ADJUSTMENT_NOTE_MAX_LENGTH,
  STOCK_ADJUSTMENT_REASON_LABEL_KEYS,
  STOCK_ADJUSTMENT_REASONS,
} from "@/features/products/constants";
import type { StockAdjustmentReason } from "@/features/products/types/adjust-inventory.types";
import type { StockAdjustBranchOption, StockAdjustFormProps, StockAdjustMode } from "@/features/products/types/variant-stock-adjust.types";
import { Input } from "@/features/shadcn/components/ui/input";
import { Label } from "@/features/shadcn/components/ui/label";
import { getBranchesAction } from "@/features/stores/actions/get-branches.action";

/**
 * The form to add or take out units of a variant: how many units go in or out (not the final
 * number), in which branch, and an optional note. It shows how much stock is left and does not
 * let a person take out more than there is. The server leaves an inventory movement with the
 * difference and a line in the activity log.
 */
export function StockAdjustForm({ variant, storeId, initialBranchId, onAdjusted, onDone }: StockAdjustFormProps) {
  const t = useTranslations("products.stockAdjust");
  const tRoot = useTranslations();
  const router = useRouter();

  const [mode, setMode] = useState<StockAdjustMode>("add");
  // The text of the field: the number is read from it while it is typed, so the result shows live
  const [unitsText, setUnitsText] = useState("");
  const [reason, setReason] = useState<StockAdjustmentReason>(STOCK_ADJUSTMENT_DEFAULT_REASON);
  const [note, setNote] = useState("");
  const [branches, setBranches] = useState<StockAdjustBranchOption[]>([]);
  const [branchId, setBranchId] = useState("");
  const [reserved, setReserved] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The branches of the store, not only the ones that already have a row for this variant: stock
  // can be added to a branch that has none yet
  useEffect(() => {
    let cancelled = false;
    void getBranchesAction({ storeId, page: 1, pageSize: 100 }).then((result) => {
      if (cancelled || result.hasError || !result.payload) return;
      const list = result.payload.data.map((branch) => ({ id: branch.id, name: branch.name, isMain: branch.isMain }));
      setBranches(list);
      // The branch the form was opened on (a row of the stock-by-branch section), else the main one
      setBranchId((current) => current || list.find((branch) => branch.id === initialBranchId)?.id || (list.find((branch) => branch.isMain) ?? list[0])?.id || "");
    });
    return () => {
      cancelled = true;
    };
  }, [storeId, initialBranchId]);

  // Units active storefront reservations hold at the selected branch — shown next to the
  // selector so a rejected decrease has an explanation instead of just an error.
  useEffect(() => {
    if (!branchId) return;
    let cancelled = false;
    void getVariantReservedAtBranchAction(variant.id, branchId, storeId).then((result) => {
      if (!cancelled && !result.hasError && result.payload != null) setReserved(result.payload);
    });
    return () => {
      cancelled = true;
    };
  }, [variant.id, branchId, storeId]);

  const current = variant.inventory.find((row) => row.branchId === branchId)?.quantity ?? 0;
  // The figure above is the stock of the SELECTED branch: with several branches the line says which one, and
  // the total of all of them, so 200 here next to a 400 in the table is not read as a mismatch
  const branchName = branches.find((branch) => branch.id === branchId)?.name;
  const totalAllBranches = variant.inventory.reduce((sum, row) => sum + row.quantity, 0);
  const amount = unitsText === "" ? 0 : Math.min(Number(unitsText), INVENTORY_ADJUST_MAX_UNITS);
  const tooMany = mode === "subtract" && amount > current;
  const result = mode === "add" ? current + amount : current - amount;
  const belowReserved = mode === "subtract" && result < reserved;
  const canSave = !!branchId && amount > 0 && !tooMany && !belowReserved && !saving;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    setError(null);

    const response = await adjustInventoryAction(
      { variantId: variant.id, branchId, delta: mode === "add" ? amount : -amount, reason, note: note.trim() || undefined },
      storeId,
    );
    setSaving(false);

    if (response.hasError || !response.payload) {
      setError(
        translateMessageKey(response.message, tRoot, tRoot(PRODUCT_ERROR_MESSAGES.UPDATE_FAILED), response.messageValues),
      );
      return;
    }

    toast.success(t("success", { count: response.payload.quantity }));
    onAdjusted?.({ branchId, quantity: response.payload.quantity });
    router.refresh();
    onDone();
  };

  return (
    <div className="flex flex-col gap-3">
      <ToggleGroup<StockAdjustMode>
        aria-label={t("modeLabel")}
        value={mode}
        onValueChange={setMode}
        options={[
          { value: "add", label: t("add"), icon: <Plus className="size-3.5" /> },
          { value: "subtract", label: t("subtract"), icon: <Minus className="size-3.5" /> },
        ]}
      />

      {branches.length > 1 && (
        <SelectField
          label={t("branchLabel")}
          value={branchId}
          onChange={setBranchId}
          options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
          disabled={saving}
        />
      )}

      {reserved > 0 && (
        <p className="text-xs text-muted-foreground">{t("reserved", { count: reserved })}</p>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`stock-adjust-units-${variant.id}`}>{t("unitsLabel")}</Label>
        <Input
          id={`stock-adjust-units-${variant.id}`}
          inputMode="numeric"
          autoComplete="off"
          value={unitsText}
          disabled={saving}
          className="text-right"
          onChange={(event) => {
            // Whole units only: anything that is not a digit is left out
            setUnitsText(event.target.value.replace(/\D/g, "").slice(0, String(INVENTORY_ADJUST_MAX_UNITS).length));
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void handleSave();
            }
          }}
        />
      </div>

      <SelectField
        label={t("reasonLabel")}
        value={reason}
        onChange={(value) => setReason(value as StockAdjustmentReason)}
        options={STOCK_ADJUSTMENT_REASONS.map((value) => ({ value, label: t(`reasons.${STOCK_ADJUSTMENT_REASON_LABEL_KEYS[value]}`) }))}
        disabled={saving}
      />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`stock-adjust-note-${variant.id}`}>{t("noteLabel")}</Label>
        <Input
          id={`stock-adjust-note-${variant.id}`}
          value={note}
          maxLength={STOCK_ADJUSTMENT_NOTE_MAX_LENGTH}
          placeholder={t("notePlaceholder")}
          disabled={saving}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>

      <p className="text-xs text-muted-foreground" aria-live="polite">
        {tooMany ? (
          <span className="text-destructive">{t("notEnough", { count: current })}</span>
        ) : belowReserved ? (
          <span className="text-destructive">{t("belowReserved", { count: reserved })}</span>
        ) : amount > 0 ? (
          t("result", { current, result })
        ) : (
          branchName && branches.length > 1
            ? t("currentAtBranch", { branch: branchName, count: current, total: totalAllBranches })
            : t("current", { count: current })
        )}
      </p>

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <CancelButton variant="outline" className="flex-1" onClick={onDone} disabled={saving} />
        <Button className="flex-1" onClick={() => void handleSave()} disabled={!canSave} isLoading={saving}>
          {t("save")}
        </Button>
      </div>
    </div>
  );
}
