"use client";

import { useTranslations } from "next-intl";

import { Badge } from "@/features/global/components/badge/badge";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { PRODUCT_EDIT_STATUS_BADGE_VARIANTS } from "@/features/products/constants";
import { useCreateProductContext } from "@/features/products/hooks";

export function EditProductDialogHeader() {
  const { step, values } = useCreateProductContext();
  const tHeader = useTranslations("products.edit.dialogHeader");
  const tStatus = useTranslations("products.status");

  const status = ((values.basicInfo.status as string) ?? "DRAFT") as keyof typeof PRODUCT_EDIT_STATUS_BADGE_VARIANTS;
  const stepKey = String(step) as "1" | "2" | "3" | "4" | "5";

  const configs: Record<string, { title: string; subtitle: string }> = {
    "1": { title: tHeader("1.title"), subtitle: tHeader("1.subtitle") },
    "2": { title: tHeader("2.title"), subtitle: tHeader("2.subtitle") },
    "3": { title: tHeader("3.title"), subtitle: tHeader("3.subtitle") },
    "4": { title: tHeader("4.title"), subtitle: tHeader("4.subtitle") },
    "5": { title: tHeader("5.title"), subtitle: tHeader("5.subtitle") },
  };

  const config = configs[stepKey];

  return (
    <DialogHeader className="px-3 pt-6 pb-2">
      <div className="flex items-center justify-center gap-3 sm:justify-start">
        <DialogTitle>{config?.title}</DialogTitle>
        {step === 1 && (
          <Badge variant={PRODUCT_EDIT_STATUS_BADGE_VARIANTS[status] ?? PRODUCT_EDIT_STATUS_BADGE_VARIANTS.DRAFT} size="sm">
            {tStatus(status.toLowerCase() as "draft" | "active" | "archived")}
          </Badge>
        )}
      </div>
      <DialogDescription>{config?.subtitle}</DialogDescription>
    </DialogHeader>
  );
}
