"use client";

import { useTranslations } from "next-intl";

import { IndustrialTableHeader } from "@/features/global/components/industrial-table";
import { PRODUCT_LIST_MESSAGES, VARIANT_ROW_GRID_CLASSNAME } from "@/features/products/constants";

export function VariantListColumnHeader() {
  const t = useTranslations();

  return (
    <IndustrialTableHeader
      gridClassName={VARIANT_ROW_GRID_CLASSNAME}
      columns={[
        { key: "variant", label: t(PRODUCT_LIST_MESSAGES.COLUMN_VARIANT) },
        { key: "sku", label: t(PRODUCT_LIST_MESSAGES.COLUMN_SKU) },
        { key: "price", label: t(PRODUCT_LIST_MESSAGES.COLUMN_PRICE) },
        { key: "stock", label: t(PRODUCT_LIST_MESSAGES.COLUMN_STOCK) },
        { key: "actions", label: t(PRODUCT_LIST_MESSAGES.COLUMN_ACTIONS) },
      ]}
    />
  );
}
