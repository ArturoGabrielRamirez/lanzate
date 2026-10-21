"use client";

import { useTranslations } from "next-intl";

import { EMPLOYEE_ROW_GRID_CLASSNAME } from "@/features/employees/constants";
import { IndustrialTableHeader } from "@/features/global/components/industrial-table";

export function EmployeeListColumnHeader() {
  const t = useTranslations("store.employees.columns");

  return (
    <IndustrialTableHeader
      gridClassName={EMPLOYEE_ROW_GRID_CLASSNAME}
      columns={[
        { key: "employee", label: t("employee") },
        { key: "role", label: t("role") },
        { key: "status", label: t("status") },
        { key: "hiredAt", label: t("hiredAt"), className: "hidden xl:block" },
        { key: "actions", label: t("actions") },
      ]}
    />
  );
}
