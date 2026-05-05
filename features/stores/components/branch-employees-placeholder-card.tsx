import { Plus, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";

import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { Item } from "@/features/global/components/item/item";

export async function BranchEmployeesPlaceholderCard() {
  const t = await getTranslations("store.branches.detail.employees");

  return (
    <BaseCard
      rounded="md"
      size="sm"
      padding="none"
      grainy
      divided
      className=""
    >
      <BaseCardHeader
        icon={<Users className="size-4" />}
        title={t("sectionTitle")}
      />
      <BaseCardContent className="flex flex-col gap-2 grow">
        <Item
          layout="vertical"
          variant="ghost"
          padding="sm"
          rounded="lg"
          icon={<Users />}
          label={t("placeholderName")}
          iconVariant="muted"
          iconSize="md"
          labelSize="md"
          className="border border-dashed border-border"
        />
      </BaseCardContent>
      <BaseCardFooter align="end">
        <Button size="sm" startIcon={<Plus className="size-3.5" />} disabled>
          Agregar empleado
        </Button>
      </BaseCardFooter>
    </BaseCard>
  );
}
