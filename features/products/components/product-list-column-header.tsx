"use client";

import { useTranslations } from "next-intl";

import { IndustrialTableHeader } from "@/features/global/components/industrial-table";
import { PRODUCT_ROW_GRID_CLASSNAME } from "@/features/products/constants";

export function ProductListColumnHeader() {
    const t = useTranslations("products.list");

    return (
        <IndustrialTableHeader
            gridClassName={PRODUCT_ROW_GRID_CLASSNAME}
            columns={[
                { key: "product", label: t("columnProduct") },
                { key: "status", label: t("columnStatus") },
                { key: "stock", label: t("columnStock") },
                { key: "sku", label: t("columnSku"), className: "hidden xl:block" },
                { key: "actions", label: t("columnActions") },
            ]}
        />
    );
}
