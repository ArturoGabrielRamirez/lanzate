"use client";

import { Clock3, KeyRound, Monitor, User } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { EmployeeRowActions } from "@/features/employees/components/employee-row-actions";
import { EMPLOYEE_ROW_GRID_CLASSNAME, EMPLOYEE_STATUS_TONE, ROLE_BADGE_VARIANTS, ROLE_LABELS } from "@/features/employees/constants";
import type { EmployeeCardRowProps } from "@/features/employees/types";
import { Avatar } from "@/features/global/components/avatar/avatar";
import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { ExpandToggleButton } from "@/features/global/components/button/expand-toggle-button";
import { IndustrialTableRow } from "@/features/global/components/industrial-table";
import { StatusBadge } from "@/features/global/components/status-badge/status-badge";
import { ROW_ACTION_BUTTON_SIZE, ROW_ACTION_BUTTON_VARIANT } from "@/features/global/constants/row-actions.constants";
import { formatDisplayDate, formatDisplayDateTime } from "@/features/global/utils/format-display-date";

export function EmployeeCardRow({
  employee,
  summary = { lastLoginAt: null, recentShifts: [] },
  subdomain,
  isOwner,
  isSelf,
}: EmployeeCardRowProps) {
  const t = useTranslations("store.employees.columns");
  const tDetails = useTranslations("store.employees.employeeDetails");
  const tPermissions = useTranslations("store.employees.permissions");
  const [expanded, setExpanded] = useState(false);
  const status = employee.is_active ? "active" : "inactive";
  const name = employee.user.displayName ?? employee.user.username ?? employee.user.email;
  const expandableId = `employee-${employee.id}`;
  const permissionKeys = [
    'can_create_orders',
    'can_update_orders',
    'can_create_products',
    'can_update_products',
    'can_manage_stock',
    'can_approve_batch_adjustments',
    'can_process_refunds',
    'can_view_reports',
    'can_manage_employees',
    'can_manage_branches',
    'can_manage_store',
    'can_manage_promotions',
    'can_operate_cash_register',
    'can_record_cash_movements',
    'can_supervise_cash_registers',
  ] as const;
  const permissions = permissionKeys.filter((key) => employee[key]);

  return (
    <IndustrialTableRow
      gridClassName={EMPLOYEE_ROW_GRID_CLASSNAME}
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
    >
      <BaseCardHeader
        icon={
          <Avatar size="md" src={employee.user.avatarUrl ?? undefined} alt={name} shape="square">
            <User className="size-5 text-muted-foreground" />
          </Avatar>
        }
        title={<span className="text-sm font-medium">{name}</span>}
        description={<span className="text-xs text-muted-foreground truncate">{employee.user.email}</span>}
      />

      <BaseCardContent className="hidden items-center justify-center md:flex">
        <Badge variant={ROLE_BADGE_VARIANTS[employee.role]} size="sm">
          {ROLE_LABELS[employee.role] ?? employee.role}
        </Badge>
      </BaseCardContent>

      <BaseCardContent className="hidden items-center justify-center md:flex">
        <StatusBadge tone={EMPLOYEE_STATUS_TONE[status]}>{t(status)}</StatusBadge>
      </BaseCardContent>

      <BaseCardContent className="hidden xl:flex flex-col justify-center gap-0.5">
        <span className="text-xs text-muted-foreground">{formatDisplayDate(employee.hired_at)}</span>
        {(employee.position || employee.department) && (
          <span className="text-xs text-muted-foreground truncate">
            {[employee.position, employee.department].filter(Boolean).join(" · ")}
          </span>
        )}
      </BaseCardContent>

      <BaseCardFooter align="center" className="gap-1.5 px-3">
        <EmployeeRowActions employee={employee} subdomain={subdomain} isOwner={isOwner} isSelf={isSelf} />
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
        <div className="grid gap-4 border-t border-border/50 px-4 pb-3 pt-3 md:grid-cols-2">
          <div className="flex flex-col gap-2 md:hidden">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              {t("role")}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={ROLE_BADGE_VARIANTS[employee.role]} size="sm">
                {ROLE_LABELS[employee.role] ?? employee.role}
              </Badge>
              <StatusBadge tone={EMPLOYEE_STATUS_TONE[status]}>{t(status)}</StatusBadge>
            </div>
            <span className="text-xs text-muted-foreground">
              {tDetails("hiredOn")}: {formatDisplayDate(employee.hired_at)}
            </span>
            {(employee.position || employee.department) && (
              <span className="text-xs text-muted-foreground">
                {[employee.position, employee.department].filter(Boolean).join(" · ")}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <KeyRound className="h-3.5 w-3.5" />
              {tDetails("permissionsAssigned")}
            </div>
            {permissions.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {permissions.map((key) => (
                  <Badge key={key} variant="outline" size="sm">
                    {tPermissions(key)}
                  </Badge>
                ))}
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">{tDetails("noPermissions")}</span>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Monitor className="h-3.5 w-3.5" />
              <span>{tDetails("lastLogin")}: {summary.lastLoginAt ? formatDisplayDateTime(summary.lastLoginAt) : tDetails("neverLoggedIn")}</span>
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <Clock3 className="h-3.5 w-3.5" />
              {tDetails("recentShifts")}
            </div>
            {summary.recentShifts.length > 0 ? (
              <div className="flex flex-col divide-y divide-border/60 rounded-md border border-border/60">
                {summary.recentShifts.map((shift) => (
                  <div key={shift.id} className="flex items-center justify-between gap-3 px-3 py-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium">{shift.registerName}</div>
                      <div className="truncate text-[10px] text-muted-foreground">{shift.branchName}</div>
                    </div>
                    <div className="text-right">
                      <Badge
                        variant={shift.status === 'OPEN' ? 'success' : shift.status === 'CONFLICT' ? 'warning' : 'muted'}
                        size="sm"
                      >
                        {tDetails(shift.status === 'OPEN' ? 'shiftOpen' : shift.status === 'CONFLICT' ? 'shiftConflict' : 'shiftClosed')}
                      </Badge>
                      <div className="mt-1 text-[10px] text-muted-foreground">{formatDisplayDateTime(shift.openedAt)}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">{tDetails("noRecentShifts")}</span>
            )}
          </div>
        </div>
      </BaseCardExpandable>
    </IndustrialTableRow>
  );
}
