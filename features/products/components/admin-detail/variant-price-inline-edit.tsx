"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { InlineEditField } from "@/features/global/components/inline-edit-field/inline-edit-field";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { updateVariantPriceAction } from "@/features/products/actions/update-variant-price.action";
import { PRODUCT_CARD_ROW_MESSAGES, PRODUCT_ERROR_MESSAGES, PRODUCT_LIST_MESSAGES } from "@/features/products/constants";
import type { VariantPriceInlineEditProps } from "@/features/products/types/variant-price-inline-edit.types";

/** Highest price a variant can have (same limit as the variant form). */
const MAX_VARIANT_PRICE = 999999.99;
const MIN_VARIANT_PRICE = 0.01;

/**
 * The price of a variant in the variants table, editable from the table: a pencil next to the
 * price (a field in the cell on a computer, a panel on a phone). It saves with
 * `updateVariantPriceAction` and refreshes the page so every number that depends on the price
 * (the price range, the summary) shows the new one.
 */
export function VariantPriceInlineEdit({ variantId, storeId, price, canEdit, size = "default" }: VariantPriceInlineEditProps) {
  const t = useTranslations();
  const router = useRouter();

  const handleSave = async (newPrice: number): Promise<string | null> => {
    const result = await updateVariantPriceAction(variantId, storeId, newPrice);

    if (result.hasError) {
      return translateMessageKey(
        result.message,
        t,
        t(PRODUCT_ERROR_MESSAGES.UPDATE_FAILED),
        result.messageValues,
      );
    }

    toast.success(t(PRODUCT_CARD_ROW_MESSAGES.PRICE_UPDATED));
    router.refresh();
    return null;
  };

  const formatted = formatCurrency(price);

  return (
    <InlineEditField
      value={price}
      display={
        size === "large" ? (
          <Typography variant="large" className="font-bold">{formatted}</Typography>
        ) : (
          <span className="text-sm font-semibold">{formatted}</span>
        )
      }
      label={t(PRODUCT_CARD_ROW_MESSAGES.EDIT_PRICE)}
      title={t(PRODUCT_LIST_MESSAGES.COLUMN_PRICE)}
      onSave={handleSave}
      canEdit={canEdit}
      min={MIN_VARIANT_PRICE}
      max={MAX_VARIANT_PRICE}
    />
  );
}
