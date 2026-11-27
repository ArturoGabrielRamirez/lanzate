import { Users } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { getCanManageEmployeesService } from "@/features/employees/services/get-can-manage-employees.service";
import { Button } from "@/features/global/components/button/button";
import { DetailHeroCard } from "@/features/global/components/detail-hero-card";
import { Item } from "@/features/global/components/item/item";
import type { BranchEmployeesInfoCardProps } from "@/features/stores/types/branch-detail.types";

/**
 * The employees card of the branch detail. Employees are not assigned to a branch: each one works in
 * the whole store and can rotate between branches, so the card says so and leads to where they are
 * managed (only for who can manage them), instead of promising a per-branch list that does not exist.
 */
export async function BranchEmployeesInfoCard({ subdomain }: BranchEmployeesInfoCardProps) {
  const t = await getTranslations("store.branches.detail.employees");
  const canManageEmployees = await getCanManageEmployeesService(subdomain);

  return (
    <DetailHeroCard
      title={t("sectionTitle")}
      footer={
        canManageEmployees ? (
          <Button size="sm" variant="outline" startIcon={<Users className="size-3.5" />} asChild>
            <Link href={`/stores/${subdomain}/operations/employees`}>{t("viewEmployees")}</Link>
          </Button>
        ) : undefined
      }
    >
      <Item
        layout="vertical"
        variant="ghost"
        padding="sm"
        rounded="control"
        icon={<Users />}
        label={t("infoTitle")}
        description={t("infoDescription")}
        iconVariant="muted"
        iconRounded="control"
        iconSize="md"
        labelSize="md"
      />
    </DetailHeroCard>
  );
}
