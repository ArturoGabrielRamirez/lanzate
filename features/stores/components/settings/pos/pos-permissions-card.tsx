"use client";

import { Package, Tag, Ticket, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { SwitchField } from '@/features/global/components/form';
import { Item } from "@/features/global/components/item/item";
import { OptionSelect } from "@/features/global/components/option-select/option-select";
import { SettingsSection } from "@/features/global/components/settings-section";
import { updateStorePosPermissionsSettingsAction } from "@/features/stores/actions/update-store-pos-permissions-settings.action";
import { POS_CUSTOMER_REQUIREMENTS } from "@/features/stores/constants/pos-settings.constants";
import { STORE_SETTINGS_ANCHORS } from "@/features/stores/constants/settings-navigation.constants";
import type { PosPermissionsCardProps } from "@/features/stores/types/components";
import type { PosPermissionsFormState } from "@/features/stores/types/pos-settings.types";

export function PosPermissionsCard({ storeId, settings }: PosPermissionsCardProps) {
  const t = useTranslations("store.settings.pos");
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState<PosPermissionsFormState>({
    customerRequirement: settings.customerRequirement,
  });

  const isDirty = form.customerRequirement !== settings.customerRequirement;

  function handleSave() {
    startTransition(async () => {
      const result = await updateStorePosPermissionsSettingsAction({ storeId, ...form });
      if (result.hasError) toast.error(t("saveError"));
      else toast.success(t("saveSuccess"));
    });
  }

  return (
    <SettingsSection id={STORE_SETTINGS_ANCHORS.POS_PERMISSIONS}
      tag={t("permissions.tag")}
      title={t("permissions.title")}
      description={t("permissions.description")}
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
            icon={<Users />} iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t("permissions.customerRequirement.label")}
            description={t("permissions.customerRequirement.description")}
            suffix={
              <OptionSelect
                className="w-44"
                aria-label={t("permissions.customerRequirement.label")}
                value={form.customerRequirement}
                onChange={(v) => setForm((prev) => ({ ...prev, customerRequirement: v }))}
                disabled={isPending}
                options={POS_CUSTOMER_REQUIREMENTS.map((req) => ({ value: req, label: t(`permissions.customerRequirements.${req}`) }))}
              />
            }
          />
          <Item
            variant="ghost" rounded="none" padding="none" size="sm"
            className="opacity-50"
            icon={<Tag />} iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t("permissions.priceOverride.label")}
            description={t("permissions.comingSoon")}
            suffix={<SwitchField hideLabel label={t("permissions.priceOverride.label")} disabled />}
          />
          <Item
            variant="ghost" rounded="none" padding="none" size="sm"
            className="opacity-50"
            icon={<Package />} iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t("permissions.customProducts.label")}
            description={t("permissions.comingSoon")}
            suffix={<SwitchField hideLabel label={t("permissions.customProducts.label")} disabled />}
          />
          <Item
            variant="ghost" rounded="none" padding="none" size="sm"
            className="opacity-50"
            icon={<Ticket />} iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t("permissions.cashierDiscounts.label")}
            description={t("permissions.comingSoon")}
            suffix={<SwitchField hideLabel label={t("permissions.cashierDiscounts.label")} disabled />}
          />
    </SettingsSection>
  );
}
