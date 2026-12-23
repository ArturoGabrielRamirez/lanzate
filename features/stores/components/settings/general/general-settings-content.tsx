"use client";

import { Store, Globe } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { SwitchField } from '@/features/global/components/form';
import { Item } from "@/features/global/components/item/item";
import { SettingsSection } from "@/features/global/components/settings-section";
import { updateStoreGeneralSettingsAction } from "@/features/stores/actions/update-store-general-settings.action";
import type {
  GeneralSettingsContentProps,
  GeneralSettingsFormState,
} from "@/features/stores/types/general-settings.types";

export function GeneralSettingsContent({
  storeId,
  initialSettings,
}: GeneralSettingsContentProps) {
  const t = useTranslations("store.settings.general");
  const [isPending, startTransition] = useTransition();
  const [settings, setSettings] =
    useState<GeneralSettingsFormState>(initialSettings);

  function handleToggle<K extends keyof GeneralSettingsFormState>(
    key: K,
    value: boolean,
  ) {
    const next = { ...settings, [key]: value };
    setSettings(next);
    startTransition(async () => {
      const result = await updateStoreGeneralSettingsAction({
        storeId,
        ...next,
      });
      if (result.hasError) {
        setSettings(settings);
        toast.error(t("saveError"));
      } else {
        toast.success(t("saveSuccess"));
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <SettingsSection tag={t("access.tag")} title={t("access.title")} description={t("access.description")}>
          <Item
            variant="ghost"
            rounded="none"
            padding="none"
            size="sm"
            icon={<Store />}
            iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t("pauseTeam.label")}
            description={t("pauseTeam.description")}
            suffix={
              <SwitchField hideLabel label={t("pauseTeam.label")}
                checked={!settings.isEnabled}
                onCheckedChange={(paused) => handleToggle("isEnabled", !paused)}
                disabled={isPending}
              />
            }
          />
          <Item
            variant="ghost"
            rounded="none"
            padding="none"
            size="sm"
            icon={<Globe />}
            iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t("storefrontEnabled.label")}
            description={t("storefrontEnabled.description")}
            suffix={
              <SwitchField hideLabel label={t("storefrontEnabled.label")}
                checked={settings.storefrontEnabled}
                onCheckedChange={(v) => handleToggle("storefrontEnabled", v)}
                disabled={isPending}
              />
            }
          />
      </SettingsSection>
    </div>
  );
}
