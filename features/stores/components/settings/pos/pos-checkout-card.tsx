"use client";

import { ChevronDown, Clock, Percent, ShoppingCart, Truck } from "lucide-react";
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
import { Item } from "@/features/global/components/item/item";
import { Input } from "@/features/shadcn/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/features/shadcn/components/ui/select";
import { cn } from "@/features/shadcn/utils/cn";
import { updateStorePosCheckoutSettingsAction } from "@/features/stores/actions/update-store-pos-checkout-settings.action";
import { usePosAccordionSection } from "@/features/stores/hooks/use-pos-accordion-section";
import { POS_CHECKOUT_MODES, POS_FULFILLMENT_TYPES } from "@/features/stores/constants/pos-settings.constants";
import type { PosCheckoutCardProps } from "@/features/stores/types/components";
import type { PosCheckoutFormState } from "@/features/stores/types/pos-settings.types";

export function PosCheckoutCard({ storeId, settings }: PosCheckoutCardProps) {
  const t = useTranslations("store.settings.pos");
  const [isPending, startTransition] = useTransition();
  const { isExpanded, toggle } = usePosAccordionSection("checkout");

  const [form, setForm] = useState<PosCheckoutFormState>({
    defaultCheckoutMode: settings.defaultCheckoutMode,
    depositDefaultPercent: settings.depositDefaultPercent,
    quoteDefaultExpirationDays: settings.quoteDefaultExpirationDays,
    defaultFulfillmentType: settings.defaultFulfillmentType,
  });

  const isDirty =
    form.defaultCheckoutMode !== settings.defaultCheckoutMode ||
    form.depositDefaultPercent !== settings.depositDefaultPercent ||
    form.quoteDefaultExpirationDays !== settings.quoteDefaultExpirationDays ||
    form.defaultFulfillmentType !== settings.defaultFulfillmentType;

  function set<K extends keyof PosCheckoutFormState>(key: K, value: PosCheckoutFormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleSave() {
    startTransition(async () => {
      const result = await updateStorePosCheckoutSettingsAction({ storeId, ...form });
      if (result.hasError) toast.error(t("saveError"));
      else toast.success(t("saveSuccess"));
    });
  }

  return (
    <BaseCard variant="default" rounded="md" grainy expandable expanded={isExpanded}>
      <BaseCardHeader
        title={t("checkout.title")}
        description={t("checkout.description")}
        icon={<ShoppingCart />}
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
          <Item
            variant="ghost" rounded="md" padding="md" size="sm" grainy
            icon={<ShoppingCart />} iconVariant="primary"
            label={t("checkout.defaultMode.label")}
            description={t("checkout.defaultMode.description")}
            suffix={
              <Select
                value={form.defaultCheckoutMode}
                onValueChange={(v) => set("defaultCheckoutMode", v)}
                disabled={isPending}
              >
                <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {POS_CHECKOUT_MODES.map((mode) => (
                    <SelectItem key={mode} value={mode}>
                      {t(`checkout.modes.${mode}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          />
          <Item
            variant="ghost" rounded="md" padding="md" size="sm" grainy
            icon={<Truck />} iconVariant="primary"
            label={t("checkout.defaultFulfillment.label")}
            description={t("checkout.defaultFulfillment.description")}
            suffix={
              <Select
                value={form.defaultFulfillmentType}
                onValueChange={(v) => set("defaultFulfillmentType", v)}
                disabled={isPending}
              >
                <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {POS_FULFILLMENT_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {t(`checkout.fulfillmentTypes.${type}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          />
          <Item
            variant="ghost" rounded="md" padding="md" size="sm" grainy
            icon={<Percent />} iconVariant="primary"
            label={t("checkout.depositPercent.label")}
            description={t("checkout.depositPercent.description")}
            suffix={
              <div className="relative">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  className="w-24 text-right pr-7"
                  value={form.depositDefaultPercent}
                  onChange={(e) => set("depositDefaultPercent", parseFloat(e.target.value) || 0)}
                  disabled={isPending}
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none">%</span>
              </div>
            }
          />
          <Item
            variant="ghost" rounded="md" padding="md" size="sm" grainy
            icon={<Clock />} iconVariant="primary"
            label={t("checkout.quoteExpiration.label")}
            description={t("checkout.quoteExpiration.description")}
            suffix={
              <div className="flex items-center gap-1.5">
                <Input
                  type="number"
                  min={1}
                  step={1}
                  className="w-20 text-right"
                  value={form.quoteDefaultExpirationDays}
                  onChange={(e) => set("quoteDefaultExpirationDays", parseInt(e.target.value) || 7)}
                  disabled={isPending}
                />
                <span className="text-xs text-muted-foreground whitespace-nowrap">{t("checkout.quoteExpiration.unit")}</span>
              </div>
            }
          />
        </BaseCardContent>
      </BaseCardExpandable>
    </BaseCard>
  );
}
