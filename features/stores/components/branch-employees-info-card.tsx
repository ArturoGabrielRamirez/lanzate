import { Users } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { getCanManageEmployeesService } from "@/features/employees/services/get-can-manage-employees.service";
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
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
    <BaseCard rounded="md" size="sm" padding="none" grainy divided className="group">
      <BaseCardHeader
        icon={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            <Users className="size-4" />
          </span>
        }
        title={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            {t("sectionTitle")}
          </span>
        }
      />
      <BaseCardContent className="flex flex-col gap-2 grow">
        <Item
          layout="vertical"
          variant="ghost"
          padding="sm"
          rounded="lg"
          icon={<Users />}
          label={t("infoTitle")}
          description={t("infoDescription")}
          iconVariant="muted"
          iconSize="md"
          labelSize="md"
        />
      </BaseCardContent>
      {canManageEmployees && (
        <BaseCardFooter align="end">
          <Button size="sm" variant="outline" startIcon={<Users className="size-3.5" />} asChild>
            <Link href={`/stores/${subdomain}/operations/employees`}>{t("viewEmployees")}</Link>
          </Button>
        </BaseCardFooter>
      )}
    </BaseCard>
  );
}
