import { DollarSign, Hash, Layers, Percent, Tag } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Badge } from "@/features/global/components/badge/badge";
import { DetailsCard } from "@/features/global/components/details-card/details-card";
import { DetailsItem } from "@/features/global/components/details-card/details-item";
import { DetailsSection } from "@/features/global/components/details-card/details-section";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { PRODUCT_STATUS_MESSAGES, VARIANT_DETAIL_MESSAGES } from "@/features/products/constants";
import type { VariantDetailsCardProps } from "@/features/products/types/components";

export async function VariantDetailsCard({ variant, subheaderSlot }: VariantDetailsCardProps) {
  const t = await getTranslations();

  return (
    <DetailsCard
      className="h-full"
      icon={<Tag className="size-4" />}
      title={t(VARIANT_DETAIL_MESSAGES.DETAILS_CARD_TITLE)}
      subheaderSlot={subheaderSlot}
      badge={
        <Badge variant="outline" size="sm">
          {t(PRODUCT_STATUS_MESSAGES[variant.product.status])}
        </Badge>
      }
      entityTitle={variant.sku}
      entitySubtitle={variant.product.name}
      metaLabel={t(VARIANT_DETAIL_MESSAGES.TOTAL_UNITS_LABEL)}
      metaValue={`${variant.totalStock} u.`}
    >
      {/* Identificadores */}
      <DetailsSection title={t(VARIANT_DETAIL_MESSAGES.IDENTIFIERS_TITLE)} first>
        <DetailsItem
          icon={<Hash className="size-3.5" />}
          iconVariant={variant.barcode ? "primary" : "muted"}
          label={t(VARIANT_DETAIL_MESSAGES.BARCODE_LABEL)}
          value={variant.barcode ?? t(VARIANT_DETAIL_MESSAGES.NO_BARCODE)}
        />
      </DetailsSection>

      {/* Precios */}
      <DetailsSection title={t(VARIANT_DETAIL_MESSAGES.PRICING_TITLE)}>
        <DetailsItem
          icon={<DollarSign className="size-3.5" />}
          iconVariant="primary"
          label={t(VARIANT_DETAIL_MESSAGES.PRICE_LABEL)}
          value={formatCurrency(variant.price)}
        />
        {variant.promotionalPrice != null && (
          <DetailsItem
            icon={<Percent className="size-3.5" />}
            iconVariant="primary"
            label={t(VARIANT_DETAIL_MESSAGES.PROMOTIONAL_PRICE_LABEL)}
            value={formatCurrency(variant.promotionalPrice)}
          />
        )}
        {variant.cost != null && (
          <DetailsItem
            icon={<Tag className="size-3.5" />}
            iconVariant="muted"
            label={t(VARIANT_DETAIL_MESSAGES.COST_LABEL)}
            value={formatCurrency(variant.cost)}
          />
        )}
      </DetailsSection>

      {/* Atributos */}
      {variant.attributeValues.length > 0 && (
        <DetailsSection title={t(VARIANT_DETAIL_MESSAGES.ATTRIBUTES_TITLE)}>
          {variant.attributeValues.map((av, i) => (
            <DetailsItem
              key={i}
              icon={<Layers className="size-3.5" />}
              iconVariant="muted"
              label={av.attribute.name}
              value={av.value}
            />
          ))}
        </DetailsSection>
      )}
    </DetailsCard>
  );
}
