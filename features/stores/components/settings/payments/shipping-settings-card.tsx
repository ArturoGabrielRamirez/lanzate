"use client";

import { ChevronDown, Package, Truck } from "lucide-react";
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
import { updateStoreShippingCheckoutSettingsAction } from "@/features/stores/actions/update-store-shipping-checkout-settings.action";
import { usePaymentsAccordionSection } from "@/features/stores/hooks/use-payments-accordion-section";
import { cn } from "@/features/shadcn/utils/cn";
import type { ShippingSettingsCardProps } from "@/features/stores/types/components";

export function ShippingSettingsCard({ storeId, checkoutSettings }: ShippingSettingsCardProps) {
  const t = useTranslations("store.settings.payments.globalSettings");
  const [isPending, startTransition] = useTransition();
  const { isExpanded, toggle } = usePaymentsAccordionSection("shipping");

  const [shippingFlatEnabled, setShippingFlatEnabled] = useState(checkoutSettings.shippingFlatRate !== null);
  const [shippingFlatValue, setShippingFlatValue] = useState<number | null>(checkoutSettings.shippingFlatRate);
  const [shippingFreeAboveEnabled, setShippingFreeAboveEnabled] = useState(checkoutSettings.shippingFreeAbove !== null);
  const [shippingFreeAboveValue, setShippingFreeAboveValue] = useState<number | null>(checkoutSettings.shippingFreeAbove);

  const effectiveShippingFlat = shippingFlatEnabled ? shippingFlatValue : null;
  const effectiveShippingFreeAbove = shippingFreeAboveEnabled ? shippingFreeAboveValue : null;

  const isDirty =
    effectiveShippingFlat !== checkoutSettings.shippingFlatRate ||
    effectiveShippingFreeAbove !== checkoutSettings.shippingFreeAbove;

  function handleSave() {
    startTransition(async () => {
      const result = await updateStoreShippingCheckoutSettingsAction({
        storeId,
        shippingFlatRate: effectiveShippingFlat,
        shippingFreeAbove: effectiveShippingFreeAbove,
      });
      if (result.hasError) toast.error(t("saveError"));
      else toast.success(t("saveSuccess"));
    });
  }

  return (
    <BaseCard variant="default" rounded="md" grainy expandable expanded={isExpanded}>
      <BaseCardHeader
        title={t("shipping.title")}
        description={t("shipping.description")}
        icon={<Truck />}
        action={
          <div className="flex items-center gap-2">
            {isDirty && (
              <Button size="sm" onClick={handleSave} isLoading={isPending}>
                {t("save")}
              </Button>
            )}
            <button
              onClick={toggle}
              className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              <ChevronDown className={cn("size-4 transition-transform duration-300", isExpanded && "rotate-180")} />
            </button>
          </div>
        }
      />
      <BaseCardExpandable className="border-t border-border">
        <BaseCardContent className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <Item
              variant="ghost" rounded="md" padding="md" size="sm" grainy
              icon={<Truck />} iconVariant="primary"
              label={t("shippingFlat.label")}
              description={t("shippingFlat.description")}
              suffix={
                <Switch
                  checked={shippingFlatEnabled}
                  onCheckedChange={(v) => {
                    setShippingFlatEnabled(v);
                    if (!v) setShippingFlatValue(null);
                    else if (shippingFlatValue === null) setShippingFlatValue(0);
                  }}
                  disabled={isPending}
                />
              }
            />
            {shippingFlatEnabled && (
              <NumberField
                label={t("shippingFlat.label")}
                hideLabel
                value={shippingFlatValue}
                controlledOnChange={setShippingFlatValue}
                tooltip={t("shippingFlat.description")}
                min={0}
                step={0.01}
                allowDecimals
                disabled={isPending}
              />
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Item
              variant="ghost" rounded="md" padding="md" size="sm" grainy
              icon={<Package />} iconVariant="primary"
              label={t("shippingFreeAbove.label")}
              description={t("shippingFreeAbove.description")}
              suffix={
                <Switch
                  checked={shippingFreeAboveEnabled}
                  onCheckedChange={(v) => {
                    setShippingFreeAboveEnabled(v);
                    if (!v) setShippingFreeAboveValue(null);
                    else if (shippingFreeAboveValue === null) setShippingFreeAboveValue(0);
                  }}
                  disabled={isPending}
                />
              }
            />
            {shippingFreeAboveEnabled && (
              <NumberField
                label={t("shippingFreeAbove.label")}
                hideLabel
                value={shippingFreeAboveValue}
                controlledOnChange={setShippingFreeAboveValue}
                tooltip={t("shippingFreeAbove.description")}
                min={0}
                step={0.01}
                allowDecimals
                disabled={isPending}
              />
            )}
          </div>
        </BaseCardContent>
      </BaseCardExpandable>
    </BaseCard>
  );
}
