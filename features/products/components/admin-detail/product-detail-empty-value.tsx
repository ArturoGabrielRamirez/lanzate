"use client";

import { useTranslations } from "next-intl";

import { Text } from "@/features/global/components/typography/text/text";
import { PRODUCT_DETAIL_MESSAGES } from "@/features/products/constants";

export function ProductDetailEmptyValue() {
  const t = useTranslations();

  return (
    <Text size="xs" className="text-muted-foreground/60 italic">
      {t(PRODUCT_DETAIL_MESSAGES.NOT_CONFIGURED)}
    </Text>
  );
}
