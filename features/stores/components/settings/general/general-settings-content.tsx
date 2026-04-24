"use client";

import { Store, Globe } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Avatar } from "@/features/global/components/avatar/avatar";
import {
  BaseCard,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Switch } from "@/features/shadcn/components/ui/switch";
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
      <BaseCard variant="default" rounded="md" grainy layout="row">
        <BaseCardHeader
          icon={
            <Avatar shape="square" size="md">
              <Store />
            </Avatar>
          }
          title={t("isEnabled.label")}
          description={t("isEnabled.description")}
        />
        <BaseCardFooter align="center">
          <Switch
            checked={settings.isEnabled}
            onCheckedChange={(v) => handleToggle("isEnabled", v)}
            disabled={isPending}
          />
        </BaseCardFooter>
      </BaseCard>

      <BaseCard variant="default" rounded="md" grainy layout="row">
        <BaseCardHeader
          icon={
            <Avatar shape="square" size="md">
              <Globe />
            </Avatar>
          }
          title={t("storefrontEnabled.label")}
          description={t("storefrontEnabled.description")}
        />
        <BaseCardFooter align="center">
          <Switch
            checked={settings.storefrontEnabled}
            onCheckedChange={(v) => handleToggle("storefrontEnabled", v)}
            disabled={isPending}
          />
        </BaseCardFooter>
      </BaseCard>
    </div>
  );
}
