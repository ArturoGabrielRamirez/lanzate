"use client";

import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";

import { PopoverDrawer } from "@/features/global/components/popover-drawer/popover-drawer";
import { Text } from "@/features/global/components/typography/text/text";
import { StockAdjustForm } from "@/features/products/components/admin-detail/stock-adjust-form";
import type { FormStockAdjustButtonProps } from "@/features/products/types/product-form-stock.types";
import { InputGroupButton } from "@/features/shadcn/components/ui/input-group";

/**
 * The pencil inside the stock field of the edit form. The stock of a product that already has some
 * is not typed again: this opens the panel to add or take out units, the same one the variants table
 * uses, which leaves an inventory movement and a line in the activity log. The adjustment is saved
 * at once, not with the "Guardar cambios" of the form.
 */
export function FormStockAdjustButton({ variantId, storeId, rows, onAdjusted }: FormStockAdjustButtonProps) {
  const t = useTranslations("products.stockAdjust");

  return (
    <PopoverDrawer
      title={t("title")}
      description={t("description")}
      contentClassName="w-80"
      // Inside the dialog of the form: the panel stays in place and not in the body, out of the dialog
      portal={false}
      trigger={
        <InputGroupButton size="icon-xs" variant="ghost" aria-label={t("edit")} title={t("edit")}>
          <Pencil />
        </InputGroupButton>
      }
    >
      {(close) => (
        <div className="flex flex-col gap-3">
          <Text size="caption">{t("savesNow")}</Text>
          <StockAdjustForm
            variant={{ id: variantId, inventory: rows }}
            storeId={storeId}
            onAdjusted={(adjustment) => onAdjusted(variantId, adjustment)}
            onDone={close}
          />
        </div>
      )}
    </PopoverDrawer>
  );
}
