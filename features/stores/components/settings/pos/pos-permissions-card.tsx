"use client";

import { ChevronDown, Package, Tag, Ticket, User, Users } from "lucide-react";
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
import { updateStorePosPermissionsSettingsAction } from "@/features/stores/actions/update-store-pos-permissions-settings.action";
import { usePosAccordionSection } from "@/features/stores/hooks/use-pos-accordion-section";
import { POS_CUSTOMER_REQUIREMENTS } from "@/features/stores/constants/pos-settings.constants";
import type { PosPermissionsCardProps } from "@/features/stores/types/components";
import type { PosPermissionsFormState } from "@/features/stores/types/pos-settings.types";

export function PosPermissionsCard({ storeId, settings }: PosPermissionsCardProps) {
  const t = useTranslations("store.settings.pos");
  const [isPending, startTransition] = useTransition();
  const { isExpanded, toggle } = usePosAccordionSection("permissions");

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
    <BaseCard variant="default" rounded="md" grainy expandable expanded={isExpanded}>
      <BaseCardHeader
        title={t("permissions.title")}
        description={t("permissions.description")}
        icon={<User />}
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
            icon={<Users />} iconVariant="primary"
            label={t("permissions.customerRequirement.label")}
            description={t("permissions.customerRequirement.description")}
            suffix={
              <Select
                value={form.customerRequirement}
                onValueChange={(v) => setForm((prev) => ({ ...prev, customerRequirement: v }))}
                disabled={isPending}
              >
                <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {POS_CUSTOMER_REQUIREMENTS.map((req) => (
                    <SelectItem key={req} value={req}>
                      {t(`permissions.customerRequirements.${req}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          />
          <Item
            variant="ghost" rounded="md" padding="md" size="sm" grainy
            className="opacity-50"
            icon={<Tag />} iconVariant="primary"
            label={t("permissions.priceOverride.label")}
            description={t("permissions.comingSoon")}
            suffix={<Switch disabled />}
          />
          <Item
            variant="ghost" rounded="md" padding="md" size="sm" grainy
            className="opacity-50"
            icon={<Package />} iconVariant="primary"
            label={t("permissions.customProducts.label")}
            description={t("permissions.comingSoon")}
            suffix={<Switch disabled />}
          />
          <Item
            variant="ghost" rounded="md" padding="md" size="sm" grainy
            className="opacity-50"
            icon={<Ticket />} iconVariant="primary"
            label={t("permissions.cashierDiscounts.label")}
            description={t("permissions.comingSoon")}
            suffix={<Switch disabled />}
          />
        </BaseCardContent>
      </BaseCardExpandable>
    </BaseCard>
  );
}
