"use client";

import { Mail } from "lucide-react";

import { InvitationRowActions } from "@/features/employees/components/invitation-row-actions";
import { INVITATION_ROW_GRID_CLASSNAME, ROLE_LABELS } from "@/features/employees/constants";
import type { InvitationCardRowProps } from "@/features/employees/types";
import { Avatar } from "@/features/global/components/avatar/avatar";
import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { IndustrialTableRow } from "@/features/global/components/industrial-table";

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString("es-ES", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function InvitationCardRow({ invitation, subdomain }: InvitationCardRowProps) {
  return (
    <IndustrialTableRow gridClassName={INVITATION_ROW_GRID_CLASSNAME}>
      <BaseCardHeader
        icon={
          <Avatar size="sm" alt={invitation.email} shape="circle">
            <Mail className="size-4 text-muted-foreground" />
          </Avatar>
        }
        title={<span className="text-sm font-medium truncate">{invitation.email}</span>}
      />

      <BaseCardContent className="hidden items-center justify-center md:flex">
        <Badge size="sm" variant="outline">
          {ROLE_LABELS[invitation.role] ?? invitation.role}
        </Badge>
      </BaseCardContent>

      <BaseCardContent className="hidden xl:flex items-center justify-center">
        <span className="text-xs text-muted-foreground">{formatDate(invitation.createdAt)}</span>
      </BaseCardContent>

      <BaseCardContent className="hidden xl:flex items-center justify-center">
        <span className="text-xs text-muted-foreground">{formatDate(invitation.expiresAt)}</span>
      </BaseCardContent>

      <BaseCardFooter align="center">
        <InvitationRowActions invitation={invitation} subdomain={subdomain} />
      </BaseCardFooter>
    </IndustrialTableRow>
  );
}
