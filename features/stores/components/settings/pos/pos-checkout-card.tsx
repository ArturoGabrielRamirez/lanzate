"use client";

import { Percent, ShoppingCart, Truck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { NumberField } from "@/features/global/components/form/number-field";
import { Item } from "@/features/global/components/item/item";
import { OptionSelect } from "@/features/global/components/option-select/option-select";
import { SettingsSection } from "@/features/global/components/settings-section";
import { updateStorePosCheckoutSettingsAction } from "@/features/stores/actions/update-store-pos-checkout-settings.action";
import { POS_CHECKOUT_MODES, POS_FULFILLMENT_TYPES } from "@/features/stores/constants/pos-settings.constants";
import { STORE_SETTINGS_ANCHORS } from "@/features/stores/constants/settings-navigation.constants";
import type { PosCheckoutCardProps } from "@/features/stores/types/components";
import type { PosCheckoutFormState } from "@/features/stores/types/pos-settings.types";

export function PosCheckoutCard({ storeId, settings }: PosCheckoutCardProps) {
  const t = useTranslations("store.settings.pos");
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState<PosCheckoutFormState>({
    defaultCheckoutMode: settings.defaultCheckoutMode,
    depositDefaultPercent: settings.depositDefaultPercent,
    defaultFulfillmentType: settings.defaultFulfillmentType,
  });

  const isDirty =
    form.defaultCheckoutMode !== settings.defaultCheckoutMode ||
    form.depositDefaultPercent !== settings.depositDefaultPercent ||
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
    <SettingsSection id={STORE_SETTINGS_ANCHORS.POS_CHECKOUT}
      tag={t("checkout.tag")}
      title={t("checkout.title")}
      description={t("checkout.description")}
      status={isDirty ? <Badge variant="warning">{t("unsaved")}</Badge> : undefined}
      footer={
        isDirty ? (
          <div className="flex justify-end p-3">
            <Button size="sm" onClick={handleSave} isLoading={isPending} data-settings-save>
              {t("save")}
            </Button>
          </div>
        ) : undefined
      }
    >
          <Item
            variant="ghost" rounded="none" padding="none" size="sm"
            icon={<ShoppingCart />} iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t("checkout.defaultMode.label")}
            description={t("checkout.defaultMode.description")}
            suffix={
              <OptionSelect
                className="w-44"
                aria-label={t("checkout.defaultMode.label")}
                value={form.defaultCheckoutMode}
                onChange={(v) => set("defaultCheckoutMode", v)}
                disabled={isPending}
                options={POS_CHECKOUT_MODES.map((mode) => ({ value: mode, label: t(`checkout.modes.${mode}`) }))}
              />
            }
          />
          <Item
            variant="ghost" rounded="none" padding="none" size="sm"
            icon={<Truck />} iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t("checkout.defaultFulfillment.label")}
            description={t("checkout.defaultFulfillment.description")}
            suffix={
              <OptionSelect
                className="w-44"
                aria-label={t("checkout.defaultFulfillment.label")}
                value={form.defaultFulfillmentType}
                onChange={(v) => set("defaultFulfillmentType", v)}
                disabled={isPending}
                options={POS_FULFILLMENT_TYPES.map((type) => ({ value: type, label: t(`checkout.fulfillmentTypes.${type}`) }))}
              />
            }
          />
          <Item
            variant="ghost" rounded="none" padding="none" size="sm"
            icon={<Percent />} iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t("checkout.depositPercent.label")}
            description={t("checkout.depositPercent.description")}
            suffix={
              <div className="w-44">
                <NumberField
                  label={t("checkout.depositPercent.label")} hideLabel
                  value={form.depositDefaultPercent}
                  controlledOnChange={(v) => set("depositDefaultPercent", v ?? 0)}
                  suffix="%"
                  min={0} max={100} step={1}
                  disabled={isPending}
                />
              </div>
            }
          />
    </SettingsSection>
  );
}
