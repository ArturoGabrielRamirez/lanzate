"use client";

import { Boxes, Infinity as InfinityIcon, Layers } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/features/global/components/badge/badge";
import { BaseCardContent } from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/features/global/components/dialog/dialog";
import { EmptyState } from "@/features/global/components/empty-state/empty-state";
import { ErrorState } from "@/features/global/components/error-state/error-state";
import { InputField } from "@/features/global/components/form/input-field";
import { NumberField } from "@/features/global/components/form/number-field";
import { SelectField } from "@/features/global/components/form/select-field";
import {
  IndustrialTableHeader,
  IndustrialTableRow,
  IndustrialTableShell,
} from "@/features/global/components/industrial-table";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { adjustVariantStockAction } from "@/features/products/actions/adjust-variant-stock.action";
import { getVariantStockOverviewAction } from "@/features/products/actions/get-variant-stock-overview.action";
import { PRODUCT_ERROR_MESSAGES } from "@/features/products/constants/messages";
import {
  ADJUST_STOCK_ROW_GRID_CLASSNAME,
  STOCK_ADJUSTMENT_DEFAULT_REASON,
  STOCK_ADJUSTMENT_MAX_QUANTITY,
  STOCK_ADJUSTMENT_NOTE_MAX_LENGTH,
  STOCK_ADJUSTMENT_REASON_LABEL_KEYS,
  STOCK_ADJUSTMENT_REASONS,
} from "@/features/products/constants/stock-adjustment.constants";
import type { AdjustStockDialogProps } from "@/features/products/types/components";
import type { StockAdjustmentReason, VariantStockOverview } from "@/features/products/types/inventory.types";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

/**
 * AdjustStockDialog — "Ajustar stock"
 *
 * Sets a variant's stock at each active branch of the store, with a reason and
 * an optional note. Saves on its own (independent of any surrounding form):
 * the server checks each branch's stock is still what this dialog showed,
 * never lets it drop under what storefront orders hold, and records a
 * MANUAL_ADJUSTMENT movement per branch (adjustVariantStockData).
 *
 * Products that track expiry (stock comes from lotes) and "Stock ilimitado"
 * variants get an explanation instead of the table.
 */
export function AdjustStockDialog({
  variantId,
  variantLabel,
  trigger,
  open: controlledOpen,
  onOpenChange,
  onAdjusted,
}: AdjustStockDialogProps) {
  const t = useTranslations("products.inventory.adjust");
  const tRoot = useTranslations();

  const isControlled = controlledOpen !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = isControlled ? controlledOpen : internalOpen;
  const setIsOpen = (value: boolean) => {
    if (!isControlled) setInternalOpen(value);
    onOpenChange?.(value);
  };

  const [overview, setOverview] = useState<VariantStockOverview | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [draft, setDraft] = useState<Record<string, number | null>>({});
  const [reason, setReason] = useState<StockAdjustmentReason>(STOCK_ADJUSTMENT_DEFAULT_REASON);
  const [note, setNote] = useState("");
  const [isLoading, startLoading] = useTransition();
  const [isSaving, startSaving] = useTransition();

  const load = useCallback(() => {
    setLoadFailed(false);
    startLoading(async () => {
      const result = await getVariantStockOverviewAction(variantId);
      if (result.hasError || !result.payload) {
        setLoadFailed(true);
        return;
      }
      const data = result.payload as VariantStockOverview;
      setOverview(data);
      setDraft(Object.fromEntries(data.branches.map((b) => [b.branchId, b.quantity ?? 0])));
    });
  }, [variantId]);

  useEffect(() => {
    if (!isOpen) return;
    setReason(STOCK_ADJUSTMENT_DEFAULT_REASON);
    setNote("");
    load();
  }, [isOpen, load]);

  const branches = overview?.branches ?? [];
  const rows = branches.map((branch) => {
    const current = branch.quantity ?? 0;
    const next = draft[branch.branchId];
    const changed = next != null && next !== current;
    // Same rule as the server: only lowering into reserved units is blocked
    const belowReserved = next != null && next < current && next < branch.reserved;
    return { branch, current, next, changed, belowReserved };
  });
  const changedRows = rows.filter((r) => r.changed);
  const hasInvalid = rows.some((r) => r.next == null || r.belowReserved);
  const delta = changedRows.reduce((sum, r) => sum + (r.next ?? 0) - r.current, 0);
  const canSave = !!overview && changedRows.length > 0 && !hasInvalid && !isSaving;

  function handleSave() {
    if (!canSave) return;
    startSaving(async () => {
      const result = await adjustVariantStockAction({
        variantId,
        adjustments: changedRows.map((r) => ({
          branchId: r.branch.branchId,
          expectedQuantity: r.branch.quantity,
          newQuantity: r.next ?? 0,
        })),
        reason,
        note: note.trim() || null,
      });

      if (result.hasError) {
        toast.error(translateMessageKey(result.message, tRoot, t("saveError"), result.messageValues));
        // Stale numbers: reload so the user sees what's there now
        if (result.message === PRODUCT_ERROR_MESSAGES.STOCK_ADJUSTMENT_CONFLICT) load();
        return;
      }

      toast.success(t("success"));
      onAdjusted?.(rows.reduce((sum, r) => sum + (r.next ?? r.current), 0));
      setIsOpen(false);
    });
  }

  const reasonOptions = STOCK_ADJUSTMENT_REASONS.map((value) => ({
    value,
    label: t(`reasons.${STOCK_ADJUSTMENT_REASON_LABEL_KEYS[value]}`),
  }));

  function renderBody() {
    if (loadFailed) {
      return <ErrorState title={t("loadError")} onRetry={load} />;
    }
    if (isLoading || !overview) {
      return (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      );
    }
    if (overview.tracksExpiry) {
      return (
        <EmptyState size="compact" icon={<Layers />} title={t("expiryManagedTitle")} description={t("expiryManagedDescription")} />
      );
    }
    if (!overview.trackInventory) {
      return (
        <EmptyState size="compact" icon={<InfinityIcon />} title={t("unlimitedTitle")} description={t("unlimitedDescription")} />
      );
    }

    return (
      <div className="flex flex-col gap-4">
        <IndustrialTableShell>
          <IndustrialTableHeader
            gridClassName={ADJUST_STOCK_ROW_GRID_CLASSNAME}
            columns={[
              { key: "branch", label: t("branch") },
              { key: "current", label: t("current") },
              { key: "reserved", label: t("reserved") },
              { key: "next", label: t("newStock") },
            ]}
          />
          {rows.map(({ branch, current, next, changed, belowReserved }) => (
            <IndustrialTableRow key={branch.branchId} gridClassName={ADJUST_STOCK_ROW_GRID_CLASSNAME}>
              <BaseCardContent className="flex-col justify-center gap-1">
                <span className="flex items-center gap-2 text-sm font-medium">
                  {branch.branchName}
                  {branch.isMain && (
                    <Badge variant="muted" size="sm">
                      {t("main")}
                    </Badge>
                  )}
                </span>
                {/* Mobile: the numeric columns collapse into this line */}
                <span className="text-xs text-muted-foreground md:hidden">
                  {t("mobileSummary", { current, reserved: branch.reserved })}
                </span>
              </BaseCardContent>
              <BaseCardContent className="hidden items-center justify-center text-sm tabular-nums md:flex">
                {branch.quantity == null ? <span className="text-muted-foreground">{t("noRow")}</span> : current}
              </BaseCardContent>
              <BaseCardContent className="hidden items-center justify-center text-sm tabular-nums text-muted-foreground md:flex">
                {branch.reserved}
              </BaseCardContent>
              <BaseCardContent className="flex-col justify-center">
                <NumberField
                  label={t("newStockFor", { branch: branch.branchName })}
                  hideLabel
                  value={next}
                  controlledOnChange={(value) => setDraft((prev) => ({ ...prev, [branch.branchId]: value }))}
                  min={0}
                  max={STOCK_ADJUSTMENT_MAX_QUANTITY}
                  step={1}
                  allowDecimals={false}
                  disabled={isSaving}
                  description={
                    belowReserved
                      ? t("belowReserved", { reserved: branch.reserved })
                      : changed
                        ? t("deltaHint", { delta: formatDelta((next ?? 0) - current) })
                        : undefined
                  }
                />
              </BaseCardContent>
            </IndustrialTableRow>
          ))}
        </IndustrialTableShell>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            label={t("reason")}
            value={reason}
            onChange={(value) => setReason(value as StockAdjustmentReason)}
            options={reasonOptions}
            disabled={isSaving}
          />
          <InputField
            label={t("note")}
            placeholder={t("notePlaceholder")}
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, STOCK_ADJUSTMENT_NOTE_MAX_LENGTH))}
            disabled={isSaving}
          />
        </div>

        <p className="text-xs text-muted-foreground" aria-live="polite">
          {changedRows.length === 0
            ? t("noChanges")
            : t("summary", { count: changedRows.length, delta: formatDelta(delta) })}
        </p>
      </div>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {!isControlled && (
        <DialogTrigger asChild>
          {trigger ?? (
            <Button type="button" variant="outline" size="sm" startIcon={<Boxes className="size-3.5" />}>
              {t("trigger")}
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description", { variant: variantLabel })}</DialogDescription>
        </DialogHeader>

        {renderBody()}

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => setIsOpen(false)} disabled={isSaving}>
            {t("cancel")}
          </Button>
          <Button type="button" onClick={handleSave} disabled={!canSave} isLoading={isSaving}>
            {t("submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function formatDelta(delta: number): string {
  return delta > 0 ? `+${delta}` : String(delta);
}
