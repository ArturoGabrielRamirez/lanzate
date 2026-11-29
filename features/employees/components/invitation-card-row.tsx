"use client";

import { Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { InvitationRowActions } from "@/features/employees/components/invitation-row-actions";
import { EMPLOYEE_ROW_GRID_CLASSNAME, EMPLOYEE_STATUS_TONE, ROLE_BADGE_VARIANTS, ROLE_LABELS } from "@/features/employees/constants";
import type { InvitationCardRowProps } from "@/features/employees/types";
import { Avatar } from "@/features/global/components/avatar/avatar";
import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { IndustrialTableRow } from "@/features/global/components/industrial-table";
import { ExpandToggleButton } from "@/features/global/components/button/expand-toggle-button";
import { ROW_ACTION_BUTTON_SIZE, ROW_ACTION_BUTTON_VARIANT } from "@/features/global/constants/row-actions.constants";
import { StatusBadge } from "@/features/global/components/status-badge/status-badge";
import { formatDisplayDate } from "@/features/global/utils/format-display-date";

/**
 * A pending invitation in the employees list: same columns as an employee row, with
 * "Pendiente" as its status and the sent and expiry dates in the date column.
 */
export function InvitationCardRow({ invitation, subdomain }: InvitationCardRowProps) {
  const t = useTranslations("store.employees.columns");
  const tDetails = useTranslations("store.employees.employeeDetails");
  const [expanded, setExpanded] = useState(false);
  const expandableId = `invitation-${invitation.id}`;

  return (
    <IndustrialTableRow
      gridClassName={EMPLOYEE_ROW_GRID_CLASSNAME}
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
    >
      <BaseCardHeader
        icon={
          <Avatar size="md" alt={invitation.email} shape="square">
            <Mail className="size-5 text-muted-foreground" />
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

      <BaseCardFooter align="center" className="gap-1.5 px-3">
        <InvitationRowActions invitation={invitation} subdomain={subdomain} />
        <ExpandToggleButton
          variant={ROW_ACTION_BUTTON_VARIANT}
          size={ROW_ACTION_BUTTON_SIZE}
          isExpanded={expanded}
          onToggle={(event) => {
            event.stopPropagation();
            setExpanded((value) => !value);
          }}
          aria-controls={expandableId}
          aria-label={expanded ? tDetails("collapse") : tDetails("expand")}
          data-row-interactive="true"
        />
      </BaseCardFooter>

      <BaseCardExpandable id={expandableId}>
        <div className="grid gap-3 border-t border-border/50 px-4 pb-3 pt-3 md:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <Badge size="sm" variant={ROLE_BADGE_VARIANTS[invitation.role]}>
              {ROLE_LABELS[invitation.role] ?? invitation.role}
            </Badge>
            <StatusBadge tone={EMPLOYEE_STATUS_TONE.pending}>{t("pending")}</StatusBadge>
          </div>
          <span className="text-xs text-muted-foreground">
            {t("sentOn", { date: formatDisplayDate(invitation.createdAt) })}
          </span>
          <span className="text-xs text-muted-foreground">
            {t("expiresOn", { date: formatDisplayDate(invitation.expiresAt) })}
          </span>
        </div>
      </BaseCardExpandable>
    </IndustrialTableRow>
  );
}
