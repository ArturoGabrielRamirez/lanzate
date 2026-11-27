"use client";

import { Check, HandCoins, Percent, ShieldAlert, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  BaseCard,
  BaseCardContent,
  BaseCardExpandable,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { ExpandToggleButton } from "@/features/global/components/button/expand-toggle-button";
import { SwitchField } from '@/features/global/components/form';
import { NumberField } from "@/features/global/components/form/number-field";
import { Item } from "@/features/global/components/item/item";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { updateStoreOrderLimitsCheckoutSettingsAction } from "@/features/stores/actions/update-store-order-limits-checkout-settings.action";
import { updateStoreTaxRateAction } from "@/features/stores/actions/update-store-tax-rate.action";
import { usePaymentsAccordionSection } from "@/features/stores/hooks/use-payments-accordion-section";
import type { MinimumsTaxesCardProps } from "@/features/stores/types/components";

export function MinimumsTaxesCard({ storeId, checkoutSettings, initialTaxRate }: MinimumsTaxesCardProps) {
  const tMin = useTranslations("store.settings.payments.globalSettings");
  const tTax = useTranslations("store.settings.payments.taxRate");
  const tGlobal = useTranslations();
  const { isExpanded, toggle } = usePaymentsAccordionSection("minimums");

  // ── Minimum order state ──────────────────────────────────────────────────
  const [minSavedValue, setMinSavedValue] = useState<number | null>(checkoutSettings.minimumOrderAmount);
  const [minEditing, setMinEditing] = useState(false);
  const [minDraft, setMinDraft] = useState<number | null>(null);
  const [isMinPending, startMinTransition] = useTransition();

  // ── Maximum order state (online only) ────────────────────────────────────
  const [maxSavedValue, setMaxSavedValue] = useState<number | null>(checkoutSettings.maximumOrderAmount);
  const [maxEditing, setMaxEditing] = useState(false);
  const [maxDraft, setMaxDraft] = useState<number | null>(null);
  const [isMaxPending, startMaxTransition] = useTransition();

  // ── Tax rate state ───────────────────────────────────────────────────────
  const [taxSavedValue, setTaxSavedValue] = useState<number | null>(initialTaxRate > 0 ? initialTaxRate : null);
  const [taxEditing, setTaxEditing] = useState(false);
  const [taxDraft, setTaxDraft] = useState<number | null>(null);
  const [isTaxPending, startTaxTransition] = useTransition();

  /** The server's reason (e.g. "the maximum has to be above the minimum"), or the generic error. */
  function showLimitError(message: string | null | undefined) {
    toast.error(translateMessageKey(message, tGlobal, tMin("saveError")));
  }

  // ── Minimum order handlers ───────────────────────────────────────────────
  function handleMinToggle(v: boolean) {
    if (v) {
      setMinDraft(minSavedValue ?? 0);
      setMinEditing(true);
    } else {
      startMinTransition(async () => {
        const r = await updateStoreOrderLimitsCheckoutSettingsAction({ storeId, minimumOrderAmount: null });
        if (r.hasError) showLimitError(r.message);
        else { setMinSavedValue(null); toast.success(tMin("saveSuccess")); }
      });
    }
  }

  function handleMinSave() {
    startMinTransition(async () => {
      const r = await updateStoreOrderLimitsCheckoutSettingsAction({ storeId, minimumOrderAmount: minDraft });
      if (r.hasError) showLimitError(r.message);
      else { setMinSavedValue(minDraft); setMinEditing(false); toast.success(tMin("saveSuccess")); }
    });
  }

  function handleMinCancel() { setMinEditing(false); }

  // ── Maximum order handlers ───────────────────────────────────────────────
  function handleMaxToggle(v: boolean) {
    if (v) {
      setMaxDraft(maxSavedValue);
      setMaxEditing(true);
    } else {
      startMaxTransition(async () => {
        const r = await updateStoreOrderLimitsCheckoutSettingsAction({ storeId, maximumOrderAmount: null });
        if (r.hasError) showLimitError(r.message);
        else { setMaxSavedValue(null); setMaxEditing(false); toast.success(tMin("saveSuccess")); }
      });
    }
  }

  function handleMaxSave() {
    startMaxTransition(async () => {
      const r = await updateStoreOrderLimitsCheckoutSettingsAction({ storeId, maximumOrderAmount: maxDraft });
      if (r.hasError) showLimitError(r.message);
      else { setMaxSavedValue(maxDraft); setMaxEditing(false); toast.success(tMin("saveSuccess")); }
    });
  }

  function handleMaxCancel() { setMaxEditing(false); }

  // ── Tax rate handlers ────────────────────────────────────────────────────
  function handleTaxToggle(v: boolean) {
    if (v) {
      setTaxDraft(taxSavedValue ?? 0);
      setTaxEditing(true);
    } else {
      startTaxTransition(async () => {
        const r = await updateStoreTaxRateAction(storeId, 0);
        if ((r as { hasError?: boolean }).hasError) toast.error(tMin("saveError"));
        else { setTaxSavedValue(null); toast.success(tMin("saveSuccess")); }
      });
    }
  }

  function handleTaxSave() {
    startTaxTransition(async () => {
      const r = await updateStoreTaxRateAction(storeId, taxDraft ?? 0);
      if ((r as { hasError?: boolean }).hasError) toast.error(tMin("saveError"));
      else { setTaxSavedValue(taxDraft); setTaxEditing(false); toast.success(tMin("saveSuccess")); }
    });
  }

  function handleTaxCancel() { setTaxEditing(false); }

  return (
    <BaseCard variant="default" rounded="md" grainy expandable expanded={isExpanded}>
      <BaseCardHeader
        title={tMin("orderLimits.title")}
        description={tMin("orderLimits.description")}
        icon={<HandCoins />}
        action={
          <ExpandToggleButton isExpanded={isExpanded} onToggle={toggle} className="text-muted-foreground" />
        }
      />
      <BaseCardExpandable className="border-t border-border">
        <BaseCardContent className="flex flex-col gap-3">

          {/* Minimum order amount */}
          <Item
            variant="ghost" rounded="md" padding="md" size="sm" grainy
            icon={<HandCoins />} iconVariant="primary"
            label={tMin("minimumOrder.label")}
            description={minSavedValue !== null && !minEditing ? formatCurrency(minSavedValue) : tMin("minimumOrder.description")}
            suffix={
              <div className="flex items-center gap-2">
                {minSavedValue !== null && !minEditing && (
                  <Button
                    variant="ghost" size="sm"
                    onClick={() => { setMinDraft(minSavedValue); setMinEditing(true); }}
                    disabled={isMinPending}
                  >
                    {tMin("edit")}
                  </Button>
                )}
                <SwitchField hideLabel label={tMin("minimumOrder.label")}
                  checked={minSavedValue !== null || minEditing}
                  onCheckedChange={handleMinToggle}
                  disabled={isMinPending}
                />
              </div>
            }
          >
            {minEditing && (
              <div className="flex w-full items-center gap-2 pt-2">
                <div className="flex-1 min-w-0">
                  <NumberField
                    label={tMin("minimumOrder.label")} hideLabel
                    value={minDraft} controlledOnChange={setMinDraft}
                    tooltip={tMin("minimumOrder.description")}
                    min={0} step={0.01} allowDecimals disabled={isMinPending}
                  />
                </div>
                <Button variant="destructive" size="sm" startIcon={<X className="size-3.5" />} onClick={handleMinCancel} disabled={isMinPending}>
                  <span className="hidden lg:inline">{tMin("cancel")}</span>
                </Button>
                <Button size="sm" startIcon={<Check className="size-3.5" />} onClick={handleMinSave} isLoading={isMinPending}>
                  <span className="hidden lg:inline">{tMin("save")}</span>
                </Button>
              </div>
            )}
          </Item>

          {/* Maximum order amount — online store only */}
          <Item
            variant="ghost" rounded="md" padding="md" size="sm" grainy
            icon={<ShieldAlert />} iconVariant="primary"
            label={tMin("maximumOrder.label")}
            description={maxSavedValue !== null && !maxEditing ? formatCurrency(maxSavedValue) : tMin("maximumOrder.description")}
            suffix={
              <div className="flex items-center gap-2">
                {maxSavedValue !== null && !maxEditing && (
                  <Button
                    variant="ghost" size="sm"
                    onClick={() => { setMaxDraft(maxSavedValue); setMaxEditing(true); }}
                    disabled={isMaxPending}
                  >
                    {tMin("edit")}
                  </Button>
                )}
                <SwitchField hideLabel label={tMin("maximumOrder.label")}
                  checked={maxSavedValue !== null || maxEditing}
                  onCheckedChange={handleMaxToggle}
                  disabled={isMaxPending}
                />
              </div>
            }
          >
            {maxEditing && (
              <div className="flex w-full items-center gap-2 pt-2">
                <div className="flex-1 min-w-0">
                  <NumberField
                    label={tMin("maximumOrder.label")} hideLabel
                    value={maxDraft} controlledOnChange={setMaxDraft}
                    tooltip={tMin("maximumOrder.description")}
                    min={0} step={0.01} allowDecimals disabled={isMaxPending}
                  />
                </div>
                <Button variant="destructive" size="sm" startIcon={<X className="size-3.5" />} onClick={handleMaxCancel} disabled={isMaxPending}>
                  <span className="hidden lg:inline">{tMin("cancel")}</span>
                </Button>
                <Button size="sm" startIcon={<Check className="size-3.5" />} onClick={handleMaxSave} isLoading={isMaxPending} disabled={maxDraft === null}>
                  <span className="hidden lg:inline">{tMin("save")}</span>
                </Button>
              </div>
            )}
          </Item>

          {/* Tax rate */}
          <Item
            variant="ghost" rounded="md" padding="md" size="sm" grainy
            icon={<Percent />} iconVariant="primary"
            label={tTax("field.label")}
            description={taxSavedValue !== null && !taxEditing ? `${taxSavedValue}%` : tTax("field.description")}
            suffix={
              <div className="flex items-center gap-2">
                {taxSavedValue !== null && !taxEditing && (
                  <Button
                    variant="ghost" size="sm"
                    onClick={() => { setTaxDraft(taxSavedValue); setTaxEditing(true); }}
                    disabled={isTaxPending}
                  >
                    {tMin("edit")}
                  </Button>
                )}
                <SwitchField hideLabel label={tTax("field.label")}
                  checked={taxSavedValue !== null || taxEditing}
                  onCheckedChange={handleTaxToggle}
                  disabled={isTaxPending}
                />
              </div>
            }
          >
            {taxEditing && (
              <div className="flex w-full items-center gap-2 pt-2">
                <div className="flex-1 min-w-0">
                  <NumberField
                    label={tTax("field.label")} hideLabel
                    value={taxDraft} controlledOnChange={setTaxDraft}
                    suffix="%" tooltip={tTax("field.description")}
                    min={0} max={100} step={0.01} allowDecimals disabled={isTaxPending}
                  />
                </div>
                <Button variant="destructive" size="sm" startIcon={<X className="size-3.5" />} onClick={handleTaxCancel} disabled={isTaxPending}>
                  <span className="hidden lg:inline">{tMin("cancel")}</span>
                </Button>
                <Button size="sm" startIcon={<Check className="size-3.5" />} onClick={handleTaxSave} isLoading={isTaxPending}>
                  <span className="hidden lg:inline">{tMin("save")}</span>
                </Button>
              </div>
            )}
          </Item>

        </BaseCardContent>
      </BaseCardExpandable>
    </BaseCard>
  );
}
