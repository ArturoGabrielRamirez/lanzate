"use client";

import { User } from "lucide-react";
import { useTranslations } from "next-intl";

import { EmployeeRowActions } from "@/features/employees/components/employee-row-actions";
import { ROLE_BADGE_CLASSES, ROLE_LABELS } from "@/features/employees/constants";
import type { EmployeeCardRowProps } from "@/features/employees/types";
import { Avatar } from "@/features/global/components/avatar/avatar";
import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString("es-ES", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function EmployeeCardRow({ employee, subdomain, isOwner, isSelf }: EmployeeCardRowProps) {
  const t = useTranslations("store.employees.columns");
  const name = employee.user.displayName ?? employee.user.username ?? employee.user.email;

  return (
    <>
    {false && (
    <BaseCard
      grainy
      rounded="md"
      hover="primary"
      layout="row"
      size="sm"
      divided
      padding="none"
      columnGap="none"
      className="*:data-[slot=base-card-content]:border-l-0 md:grid! md:grid-cols-[2fr_1fr_1fr_100px] xl:grid-cols-[2fr_1fr_1fr_1.5fr_100px] md:*:data-[slot=base-card-content]:border-l"
    >
      <BaseCardHeader
        icon={
          <Avatar size="sm" src={employee.user.avatarUrl ?? undefined} alt={name} shape="circle">
            <User className="size-4 text-muted-foreground" />
          </Avatar>
        }
        title={<span className="text-sm font-medium">{name}</span>}
        description={<span className="text-xs text-muted-foreground truncate">{employee.user.email}</span>}
      />

      <BaseCardContent className="hidden items-center justify-center md:flex">
        <Badge className={ROLE_BADGE_CLASSES[employee.role]} size="sm">
          {ROLE_LABELS[employee.role] ?? employee.role}
        </Badge>
      </BaseCardContent>

      <BaseCardContent className="hidden items-center justify-center md:flex">
        <Badge
          size="sm"
          className={
            employee.is_active
              ? "bg-green-100 text-green-700 border-green-200"
              : "bg-red-100 text-red-700 border-red-200"
          }
        >
          {employee.is_active ? t("active") : t("inactive")}
        </Badge>
      </BaseCardContent>

      <BaseCardContent className="hidden xl:flex flex-col justify-center gap-0.5">
        <span className="text-xs text-muted-foreground">{formatDate(employee.hired_at)}</span>
        {(employee.position || employee.department) && (
          <span className="text-xs text-muted-foreground truncate">
            {[employee.position, employee.department].filter(Boolean).join(" · ")}
          </span>
        )}
      </BaseCardContent>

      <BaseCardFooter align="center">
        <EmployeeRowActions employee={employee} subdomain={subdomain} isOwner={isOwner} isSelf={isSelf} />
      </BaseCardFooter>
    </BaseCard>
    )}

    <BaseCard
      variant="outline"
      rounded="none"
      hover="muted"
      layout="row"
      size="sm"
      divided
      padding="none"
      columnGap="none"
      className="border-0 shadow-none *:data-[slot=base-card-content]:border-l-0 md:grid! md:grid-cols-[2fr_1fr_1fr_100px] xl:grid-cols-[2fr_1fr_1fr_1.5fr_100px] md:*:data-[slot=base-card-content]:border-l"
    >
      <BaseCardHeader
        icon={
          <Avatar size="sm" src={employee.user.avatarUrl ?? undefined} alt={name} shape="circle">
            <User className="size-4 text-muted-foreground" />
          </Avatar>
        }
        title={<span className="text-sm font-medium">{name}</span>}
        description={<span className="text-xs text-muted-foreground truncate">{employee.user.email}</span>}
      />

      <BaseCardContent className="hidden items-center justify-center md:flex">
        <Badge className={ROLE_BADGE_CLASSES[employee.role]} size="sm">
          {ROLE_LABELS[employee.role] ?? employee.role}
        </Badge>
      </BaseCardContent>

      <BaseCardContent className="hidden items-center justify-center md:flex">
        <Badge
          size="sm"
          className={
            employee.is_active
              ? "bg-green-100 text-green-700 border-green-200"
              : "bg-red-100 text-red-700 border-red-200"
          }
        >
          {employee.is_active ? t("active") : t("inactive")}
        </Badge>
      </BaseCardContent>

      <BaseCardContent className="hidden xl:flex flex-col justify-center gap-0.5">
        <span className="text-xs text-muted-foreground">{formatDate(employee.hired_at)}</span>
        {(employee.position || employee.department) && (
          <span className="text-xs text-muted-foreground truncate">
            {[employee.position, employee.department].filter(Boolean).join(" · ")}
          </span>
        )}
      </BaseCardContent>

      <BaseCardFooter align="center">
        <EmployeeRowActions employee={employee} subdomain={subdomain} isOwner={isOwner} isSelf={isSelf} />
      </BaseCardFooter>
    </BaseCard>
    </>
  );
}
