"use client";

import { useTranslations } from "next-intl";

import type { InitialStockBranchFieldProps } from "@/features/products/types/initial-stock-branch-field.types";
import { Label } from "@/features/shadcn/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/features/shadcn/components/ui/select";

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
    <div className="space-y-1.5">
      <Label className="text-sm">{t("initialStockBranchLabel")}</Label>
      <Select value={selected} onValueChange={onChange}>
        <SelectTrigger aria-label={t("initialStockBranchLabel")}>
          <SelectValue placeholder={t("initialStockBranchPlaceholder")} />
        </SelectTrigger>
        <SelectContent>
          {branches.map((branch) => (
            <SelectItem key={branch.id} value={branch.id}>
              {branch.isMain ? t("initialStockBranchMain", { name: branch.name }) : branch.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">{t("initialStockBranchHint")}</p>
    </div>
  );
}
