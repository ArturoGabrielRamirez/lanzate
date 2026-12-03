"use client";

import { Store, Globe } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { SwitchField } from '@/features/global/components/form';
import { Item } from "@/features/global/components/item/item";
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
      <BaseCard divided rounded="md" grainy>
        <BaseCardHeader
          title={t("access.title")}
          description={t("access.description")}
          icon={<Store />}
        />
        <BaseCardContent className="gap-3 flex flex-col">
          <Item
            variant="ghost"
            rounded="md"
            padding="md"
            size="sm"
            grainy
            icon={<Store />}
            iconVariant="primary"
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
            rounded="md"
            padding="md"
            size="sm"
            grainy
            icon={<Globe />}
            iconVariant="primary"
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
        </BaseCardContent>
      </BaseCard>
    </div>
  );
}
