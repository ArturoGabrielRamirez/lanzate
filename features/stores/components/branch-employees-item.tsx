import { Pencil } from "lucide-react";

import { Button } from "@/features/global/components/button/button";
import { DetailsItem } from "@/features/global/components/details-card/details-item";
import type { BranchEmployeesItemProps } from "@/features/stores/types/branch-detail.types";
import { Link } from "@/i18n/navigation";

/**
 * The employees row of the branch details card. Employees are not assigned to a branch: each one
 * works in the whole store and can rotate between branches, so the row says so and, for who can
 * manage employees, the pencil leads to where they are managed (instead of a per-branch list that
 * does not exist).
 */
export function BranchEmployeesItem({ subdomain, canManage, label, value, tooltip }: BranchEmployeesItemProps) {
  return (
    <DetailsItem
      label={label}
      value={value}
      editTooltip={tooltip}
      hideEditButton={!canManage}
      editTrigger={
        canManage ? (
          <Button size="icon-xs" variant="ghost" aria-label={tooltip} asChild>
            <Link href={`/stores/${subdomain}/operations/employees`}>
              <Pencil />
            </Link>
          </Button>
        ) : undefined
      }
    />
  );
}
