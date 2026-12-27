"use client";

import { useTranslations } from "next-intl";

import { SelectField } from "@/features/global/components/form";
import type { InitialStockBranchFieldProps } from "@/features/products/types/initial-stock-branch-field.types";

/**
 * Which branch receives the stock typed in the create form. Without a choice it goes to the main
 * branch, so the field opens on that one: it says where the stock lands instead of leaving it
 * implicit. The parent only draws it when the store has more than one branch (with one there is
 * nothing to choose, so nobody is asked).
 */
export function InitialStockBranchField({ branches, value, onChange }: InitialStockBranchFieldProps) {
  const t = useTranslations("products.create.steps.optionsVariants");
  const selected = value ?? branches.find((branch) => branch.isMain)?.id ?? branches[0]?.id ?? "";

  return (
    <SelectField
      label={t("initialStockBranchLabel")}
      value={selected}
      onChange={onChange}
      placeholder={t("initialStockBranchPlaceholder")}
      description={t("initialStockBranchHint")}
      options={branches.map((branch) => ({
        value: branch.id,
        label: branch.isMain ? t("initialStockBranchMain", { name: branch.name }) : branch.name,
      }))}
    />
  );
}
