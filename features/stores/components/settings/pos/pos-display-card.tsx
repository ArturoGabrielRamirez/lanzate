"use client";

import { DollarSign, FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { SwitchField } from '@/features/global/components/form';
import { Item } from "@/features/global/components/item/item";
import { OptionSelect } from "@/features/global/components/option-select/option-select";
import { SettingsSection } from "@/features/global/components/settings-section";
import { updateStorePosDisplaySettingsAction } from "@/features/stores/actions/update-store-pos-display-settings.action";
import { POS_NOTES_REQUIREMENTS } from "@/features/stores/constants/pos-settings.constants";
import { usePosAccordionSection } from "@/features/stores/hooks/use-pos-accordion-section";
import type { PosDisplayCardProps } from "@/features/stores/types/components";
import type { PosDisplayFormState } from "@/features/stores/types/pos-settings.types";

export function PosDisplayCard({ storeId, settings }: PosDisplayCardProps) {
  const t = useTranslations("store.settings.pos");
  const [isPending, startTransition] = useTransition();
  const { isExpanded, toggle } = usePosAccordionSection("display");

  const [form, setForm] = useState<PosDisplayFormState>({
    showProductCost: settings.showProductCost,
    notesRequirement: settings.notesRequirement,
  });

  const isDirty =
    form.showProductCost !== settings.showProductCost ||
    form.notesRequirement !== settings.notesRequirement;

  function set<K extends keyof PosDisplayFormState>(key: K, value: PosDisplayFormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleSave() {
    startTransition(async () => {
      const result = await updateStorePosDisplaySettingsAction({ storeId, ...form });
      if (result.hasError) toast.error(t("saveError"));
      else toast.success(t("saveSuccess"));
    });
  }

  return (
    <SettingsSection
      tag={t("display.tag")}
      title={t("display.title")}
      description={t("display.description")}
      status={isDirty ? <Badge variant="warning">{t("unsaved")}</Badge> : undefined}
      collapsible={{ expanded: isExpanded, onToggle: toggle }}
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
            variant="ghost" rounded="none" padding="md" size="sm"
            icon={<DollarSign />} iconVariant="primary"
            label={t("display.showCost.label")}
            description={t("display.showCost.description")}
            suffix={
              <SwitchField hideLabel label={t("display.showCost.label")}
                checked={form.showProductCost}
                onCheckedChange={(v) => set("showProductCost", v)}
                disabled={isPending}
              />
            }
          />
          <Item
            variant="ghost" rounded="none" padding="md" size="sm"
            icon={<FileText />} iconVariant="primary"
            label={t("display.orderNotes.label")}
            description={t("display.orderNotes.description")}
            suffix={
              <OptionSelect
                className="w-44"
                aria-label={t("display.orderNotes.label")}
                value={form.notesRequirement}
                onChange={(v) => set("notesRequirement", v)}
                disabled={isPending}
                options={POS_NOTES_REQUIREMENTS.map((req) => ({ value: req, label: t(`display.orderNotesRequirements.${req}`) }))}
              />
            }
          />
    </SettingsSection>
  );
}
