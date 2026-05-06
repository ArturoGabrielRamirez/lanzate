"use client";

import { ChevronDown, DollarSign, FileText, Hash, MonitorSmartphone } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/features/shadcn/components/ui/select";
import { Switch } from "@/features/shadcn/components/ui/switch";
import { cn } from "@/features/shadcn/utils/cn";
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
    roundTotals: settings.roundTotals,
    notesRequirement: settings.notesRequirement,
  });

  const isDirty =
    form.showProductCost !== settings.showProductCost ||
    form.roundTotals !== settings.roundTotals ||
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
    <BaseCard variant="default" rounded="md" grainy expandable expanded={isExpanded}>
      <BaseCardHeader
        title={t("display.title")}
        description={t("display.description")}
        icon={<MonitorSmartphone />}
        action={
          <div className="flex items-center gap-2">
            {isDirty && (
              <Button size="sm" onClick={handleSave} isLoading={isPending} data-settings-save>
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
            icon={<DollarSign />} iconVariant="primary"
            label={t("display.showCost.label")}
            description={t("display.showCost.description")}
            suffix={
              <Switch
                checked={form.showProductCost}
                onCheckedChange={(v) => set("showProductCost", v)}
                disabled={isPending}
              />
            }
          />
          <Item
            variant="ghost" rounded="md" padding="md" size="sm" grainy
            icon={<Hash />} iconVariant="primary"
            label={t("display.roundTotals.label")}
            description={t("display.roundTotals.description")}
            suffix={
              <Switch
                checked={form.roundTotals}
                onCheckedChange={(v) => set("roundTotals", v)}
                disabled={isPending}
              />
            }
          />
          <Item
            variant="ghost" rounded="md" padding="md" size="sm" grainy
            icon={<FileText />} iconVariant="primary"
            label={t("display.orderNotes.label")}
            description={t("display.orderNotes.description")}
            suffix={
              <Select
                value={form.notesRequirement}
                onValueChange={(v) => set("notesRequirement", v)}
                disabled={isPending}
              >
                <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {POS_NOTES_REQUIREMENTS.map((req) => (
                    <SelectItem key={req} value={req}>
                      {t(`display.orderNotesRequirements.${req}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          />
        </BaseCardContent>
      </BaseCardExpandable>
    </BaseCard>
  );
}
