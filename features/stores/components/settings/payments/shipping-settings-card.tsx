"use client";

import { Check, ChevronDown, Package, Truck, X } from "lucide-react";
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
import { NumberField } from "@/features/global/components/form/number-field";
import { Item } from "@/features/global/components/item/item";
import { Switch } from "@/features/shadcn/components/ui/switch";
import { cn } from "@/features/shadcn/utils/cn";
import { updateStoreShippingCheckoutSettingsAction } from "@/features/stores/actions/update-store-shipping-checkout-settings.action";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { usePaymentsAccordionSection } from "@/features/stores/hooks/use-payments-accordion-section";
import type { ShippingSettingsCardProps } from "@/features/stores/types/components";

export function ShippingSettingsCard({
  storeId,
  checkoutSettings,
}: ShippingSettingsCardProps) {
  const t = useTranslations("store.settings.payments.globalSettings");
  const { isExpanded, toggle } = usePaymentsAccordionSection("shipping");

  // ── Flat rate state ──────────────────────────────────────────────────────
  const [flatSavedValue, setFlatSavedValue] = useState<number | null>(
    checkoutSettings.shippingFlatRate,
  );
  const [flatEditing, setFlatEditing] = useState(false);
  const [flatDraft, setFlatDraft] = useState<number | null>(null);
  const [isFlatPending, startFlatTransition] = useTransition();

  // ── Free above state ─────────────────────────────────────────────────────
  const [freeAboveSavedValue, setFreeAboveSavedValue] = useState<number | null>(
    checkoutSettings.shippingFreeAbove,
  );
  const [freeAboveEditing, setFreeAboveEditing] = useState(false);
  const [freeAboveDraft, setFreeAboveDraft] = useState<number | null>(null);
  const [isFreeAbovePending, startFreeAboveTransition] = useTransition();

  // ── Flat handlers ────────────────────────────────────────────────────────
  function handleFlatToggle(v: boolean) {
    if (v) {
      setFlatDraft(flatSavedValue ?? 0);
      setFlatEditing(true);
    } else {
      startFlatTransition(async () => {
        const r = await updateStoreShippingCheckoutSettingsAction({
          storeId,
          shippingFlatRate: null,
          shippingFreeAbove: freeAboveSavedValue,
        });
        if (r.hasError) toast.error(t("saveError"));
        else { setFlatSavedValue(null); toast.success(t("saveSuccess")); }
      });
    }
  }

  function handleFlatSave() {
    startFlatTransition(async () => {
      const r = await updateStoreShippingCheckoutSettingsAction({
        storeId,
        shippingFlatRate: flatDraft,
        shippingFreeAbove: freeAboveSavedValue,
      });
      if (r.hasError) toast.error(t("saveError"));
      else {
        setFlatSavedValue(flatDraft);
        setFlatEditing(false);
        toast.success(t("saveSuccess"));
      }
    });
  }

  function handleFlatCancel() { setFlatEditing(false); }

  // ── Free above handlers ──────────────────────────────────────────────────
  function handleFreeAboveToggle(v: boolean) {
    if (v) {
      setFreeAboveDraft(freeAboveSavedValue ?? 0);
      setFreeAboveEditing(true);
    } else {
      startFreeAboveTransition(async () => {
        const r = await updateStoreShippingCheckoutSettingsAction({
          storeId,
          shippingFlatRate: flatSavedValue,
          shippingFreeAbove: null,
        });
        if (r.hasError) toast.error(t("saveError"));
        else { setFreeAboveSavedValue(null); toast.success(t("saveSuccess")); }
      });
    }
  }

  function handleFreeAboveSave() {
    startFreeAboveTransition(async () => {
      const r = await updateStoreShippingCheckoutSettingsAction({
        storeId,
        shippingFlatRate: flatSavedValue,
        shippingFreeAbove: freeAboveDraft,
      });
      if (r.hasError) toast.error(t("saveError"));
      else {
        setFreeAboveSavedValue(freeAboveDraft);
        setFreeAboveEditing(false);
        toast.success(t("saveSuccess"));
      }
    });
  }

  function handleFreeAboveCancel() { setFreeAboveEditing(false); }

  return (
    <BaseCard
      variant="default"
      rounded="md"
      grainy
      expandable
      expanded={isExpanded}
    >
      <BaseCardHeader
        title={t("shipping.title")}
        description={t("shipping.description")}
        icon={<Truck />}
        action={
          <button
            onClick={toggle}
            className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <ChevronDown
              className={cn(
                "size-4 transition-transform duration-300",
                isExpanded && "rotate-180",
              )}
            />
          </button>
        }
      />
      <BaseCardExpandable className="border-t border-border">
        <BaseCardContent className="flex flex-col gap-3">

          {/* Flat shipping rate */}
          <Item
            variant="ghost"
            rounded="md"
            padding="md"
            size="sm"
            grainy
            icon={<Truck />}
            iconVariant="primary"
            label={t("shippingFlat.label")}
            description={flatSavedValue !== null && !flatEditing ? formatCurrency(flatSavedValue) : t("shippingFlat.description")}
            suffix={
              <div className="flex items-center gap-2">
                {flatSavedValue !== null && !flatEditing && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => { setFlatDraft(flatSavedValue); setFlatEditing(true); }}
                    disabled={isFlatPending}
                  >
                    {t("edit")}
                  </Button>
                )}
                <Switch
                  checked={flatSavedValue !== null || flatEditing}
                  onCheckedChange={handleFlatToggle}
                  disabled={isFlatPending}
                />
              </div>
            }
          >
            {flatEditing && (
              <div className="flex w-full items-center gap-2 pt-2">
                <div className="flex-1 min-w-0">
                  <NumberField
                    label={t("shippingFlat.label")}
                    hideLabel
                    value={flatDraft}
                    controlledOnChange={setFlatDraft}
                    tooltip={t("shippingFlat.description")}
                    min={0}
                    step={0.01}
                    allowDecimals
                    disabled={isFlatPending}
                  />
                </div>
                <Button variant="destructive" size="sm" startIcon={<X className="size-3.5" />} onClick={handleFlatCancel} disabled={isFlatPending}>
                  <span className="hidden lg:inline">{t("cancel")}</span>
                </Button>
                <Button size="sm" startIcon={<Check className="size-3.5" />} onClick={handleFlatSave} isLoading={isFlatPending} data-settings-save>
                  <span className="hidden lg:inline">{t("save")}</span>
                </Button>
              </div>
            )}
          </Item>

          {/* Free shipping above */}
          <Item
            variant="ghost"
            rounded="md"
            padding="md"
            size="sm"
            grainy
            icon={<Package />}
            iconVariant="primary"
            label={t("shippingFreeAbove.label")}
            description={freeAboveSavedValue !== null && !freeAboveEditing ? formatCurrency(freeAboveSavedValue) : t("shippingFreeAbove.description")}
            suffix={
              <div className="flex items-center gap-2">
                {freeAboveSavedValue !== null && !freeAboveEditing && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => { setFreeAboveDraft(freeAboveSavedValue); setFreeAboveEditing(true); }}
                    disabled={isFreeAbovePending}
                  >
                    {t("edit")}
                  </Button>
                )}
                <Switch
                  checked={freeAboveSavedValue !== null || freeAboveEditing}
                  onCheckedChange={handleFreeAboveToggle}
                  disabled={isFreeAbovePending}
                />
              </div>
            }
          >
            {freeAboveEditing && (
              <div className="flex w-full items-center gap-2 pt-2">
                <div className="flex-1 min-w-0">
                  <NumberField
                    label={t("shippingFreeAbove.label")}
                    hideLabel
                    value={freeAboveDraft}
                    controlledOnChange={setFreeAboveDraft}
                    tooltip={t("shippingFreeAbove.description")}
                    min={0}
                    step={0.01}
                    allowDecimals
                    disabled={isFreeAbovePending}
                  />
                </div>
                <Button variant="destructive" size="sm" startIcon={<X className="size-3.5" />} onClick={handleFreeAboveCancel} disabled={isFreeAbovePending}>
                  <span className="hidden lg:inline">{t("cancel")}</span>
                </Button>
                <Button size="sm" startIcon={<Check className="size-3.5" />} onClick={handleFreeAboveSave} isLoading={isFreeAbovePending} data-settings-save>
                  <span className="hidden lg:inline">{t("save")}</span>
                </Button>
              </div>
            )}
          </Item>

        </BaseCardContent>
      </BaseCardExpandable>
    </BaseCard>
  );
}
