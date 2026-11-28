"use client";

import { Mail } from "lucide-react";
import { useTranslations } from "next-intl";

import { InvitationRowActions } from "@/features/employees/components/invitation-row-actions";
import { EMPLOYEE_ROW_GRID_CLASSNAME, EMPLOYEE_STATUS_TONE, ROLE_BADGE_VARIANTS, ROLE_LABELS } from "@/features/employees/constants";
import type { InvitationCardRowProps } from "@/features/employees/types";
import { Avatar } from "@/features/global/components/avatar/avatar";
import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { IndustrialTableRow } from "@/features/global/components/industrial-table";
import { StatusBadge } from "@/features/global/components/status-badge/status-badge";
import { formatDisplayDate } from "@/features/global/utils/format-display-date";

/**
 * A pending invitation in the employees list: same columns as an employee row, with
 * "Pendiente" as its status and the sent and expiry dates in the date column.
 */
export function InvitationCardRow({ invitation, subdomain }: InvitationCardRowProps) {
  const t = useTranslations("store.employees.columns");

  return (
    <IndustrialTableRow gridClassName={EMPLOYEE_ROW_GRID_CLASSNAME}>
      <BaseCardHeader
        icon={
          <Avatar size="sm" alt={invitation.email} shape="circle">
            <Mail className="size-4 text-muted-foreground" />
          </Avatar>
        }
        title={<span className="text-sm font-medium truncate">{invitation.email}</span>}
        description={<span className="text-xs text-muted-foreground">{t("invitation")}</span>}
      />

      <BaseCardContent className="hidden items-center justify-center md:flex">
        <Badge size="sm" variant={ROLE_BADGE_VARIANTS[invitation.role]}>
          {ROLE_LABELS[invitation.role] ?? invitation.role}
        </Badge>
      </BaseCardContent>

      <BaseCardContent className="hidden items-center justify-center md:flex">
        <StatusBadge tone={EMPLOYEE_STATUS_TONE.pending}>{t("pending")}</StatusBadge>
      </BaseCardContent>

      <BaseCardContent className="hidden xl:flex flex-col justify-center gap-0.5">
        <span className="text-xs text-muted-foreground">{t("sentOn", { date: formatDisplayDate(invitation.createdAt) })}</span>
        <span className="text-xs text-muted-foreground">{t("expiresOn", { date: formatDisplayDate(invitation.expiresAt) })}</span>
      </BaseCardContent>

      <BaseCardFooter align="center">
        <InvitationRowActions invitation={invitation} subdomain={subdomain} />
      </BaseCardFooter>
    </IndustrialTableRow>
  );
}
