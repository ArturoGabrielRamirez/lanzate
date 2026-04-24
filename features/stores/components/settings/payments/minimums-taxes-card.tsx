"use client";

import { ChevronDown, HandCoins, Percent } from "lucide-react";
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
import { updateStoreMinimumOrderCheckoutSettingsAction } from "@/features/stores/actions/update-store-minimum-order-checkout-settings.action";
import { updateStoreTaxRateAction } from "@/features/stores/actions/update-store-tax-rate.action";
import { usePaymentsAccordionSection } from "@/features/stores/hooks/use-payments-accordion-section";
import { cn } from "@/features/shadcn/utils/cn";
import type { MinimumsTaxesCardProps } from "@/features/stores/types/components";

export function MinimumsTaxesCard({ storeId, checkoutSettings, initialTaxRate }: MinimumsTaxesCardProps) {
  const tMin = useTranslations("store.settings.payments.globalSettings");
  const tTax = useTranslations("store.settings.payments.taxRate");
  const [isPending, startTransition] = useTransition();
  const { isExpanded, toggle } = usePaymentsAccordionSection("minimums");

  const [minEnabled, setMinEnabled] = useState(checkoutSettings.minimumOrderAmount !== null);
  const [minValue, setMinValue] = useState<number | null>(checkoutSettings.minimumOrderAmount);
  const [taxEnabled, setTaxEnabled] = useState(initialTaxRate > 0);
  const [taxValue, setTaxValue] = useState<number | null>(initialTaxRate > 0 ? initialTaxRate : null);

  const effectiveMin = minEnabled ? minValue : null;
  const effectiveTax = taxEnabled ? (taxValue ?? 0) : 0;

  const isDirty =
    effectiveMin !== checkoutSettings.minimumOrderAmount ||
    effectiveTax !== initialTaxRate;

  function handleSave() {
    startTransition(async () => {
      const promises: Promise<unknown>[] = [];
      if (effectiveMin !== checkoutSettings.minimumOrderAmount)
        promises.push(updateStoreMinimumOrderCheckoutSettingsAction({ storeId, minimumOrderAmount: effectiveMin }));
      if (effectiveTax !== initialTaxRate)
        promises.push(updateStoreTaxRateAction(storeId, effectiveTax));

      const results = await Promise.all(promises);
      const hasError = results.some((r) => (r as { hasError?: boolean }).hasError);
      if (hasError) toast.error(tMin("saveError"));
      else toast.success(tMin("saveSuccess"));
    });
  }

  return (
    <BaseCard variant="default" rounded="md" grainy expandable expanded={isExpanded}>
      <BaseCardHeader
        title={tMin("orderLimits.title")}
        description={tMin("orderLimits.description")}
        icon={<HandCoins />}
        action={
          <div className="flex items-center gap-2">
            {isDirty && (
              <Button size="sm" onClick={handleSave} isLoading={isPending}>
                {tMin("save")}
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
              icon={<HandCoins />} iconVariant="primary"
              label={tMin("minimumOrder.label")}
              description={tMin("minimumOrder.description")}
              suffix={
                <Switch
                  checked={minEnabled}
                  onCheckedChange={(v) => {
                    setMinEnabled(v);
                    if (!v) setMinValue(null);
                    else if (minValue === null) setMinValue(0);
                  }}
                  disabled={isPending}
                />
              }
            />
            {minEnabled && (
              <NumberField
                label={tMin("minimumOrder.label")}
                hideLabel
                value={minValue}
                controlledOnChange={setMinValue}
                tooltip={tMin("minimumOrder.description")}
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
              icon={<Percent />} iconVariant="primary"
              label={tTax("field.label")}
              description={tTax("field.description")}
              suffix={
                <Switch
                  checked={taxEnabled}
                  onCheckedChange={(v) => {
                    setTaxEnabled(v);
                    if (v && taxValue === null) setTaxValue(0);
                  }}
                  disabled={isPending}
                />
              }
            />
            {taxEnabled && (
              <NumberField
                label={tTax("field.label")}
                hideLabel
                value={taxValue}
                controlledOnChange={setTaxValue}
                suffix="%"
                tooltip={tTax("field.description")}
                min={0}
                max={100}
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
