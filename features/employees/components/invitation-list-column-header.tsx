"use client";

import { useTranslations } from "next-intl";

import { INVITATION_ROW_GRID_CLASSNAME } from "@/features/employees/constants";
import { IndustrialTableHeader } from "@/features/global/components/industrial-table";

export function InvitationListColumnHeader() {
  const t = useTranslations("store.employees.columns");

  return (
    <IndustrialTableHeader
      gridClassName={INVITATION_ROW_GRID_CLASSNAME}
      columns={[
        { key: "email", label: t("email") },
        { key: "role", label: t("role") },
        { key: "sent", label: t("sent"), className: "hidden xl:block" },
        { key: "expires", label: t("expires"), className: "hidden xl:block" },
        { key: "actions", label: t("actions") },
      ]}
    />
  );
}
