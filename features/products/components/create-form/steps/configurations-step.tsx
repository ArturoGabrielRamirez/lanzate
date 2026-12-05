"use client";

import { Sparkles, Star, Megaphone } from "lucide-react";
import { useTranslations } from "next-intl";

import { Item } from "@/features/global/components/item/item";
import { useStepValidation } from "@/features/global/multi-step-form/hooks";
import { useCreateProductContext } from "@/features/products/hooks";

/**
 * ConfigurationsStep - Step 4 of product creation
 *
 * Handles product configuration flags: featured, isNew, allowPromotions.
 * trackInventory, tracksExpiry, isDigital, and type-specific fields all live
 * in OptionsVariantsStep (step 3) alongside stock.
 *
 * "Permitir promociones" only shows in edit mode (isEditing) — it defaults to
 * true for every new product and only matters as an opt-out from future
 * store-wide (ALL_STORE) sale events, which can't be known yet at creation
 * time. Showing it in the create wizard just adds a decision nobody needs to
 * make yet; it stays reachable from the product's edit view once it exists.
 */
export function ConfigurationsStep({ isEditing = false }: { isEditing?: boolean }) {
  const t = useTranslations("products.create.steps.configurations");
  const { values, setValues, setStepValid } = useCreateProductContext();
  const { configurations } = values;
  const { isFeatured, isNew, allowPromotions } = configurations;

  // Step is always valid (all settings have defaults)
  useStepValidation(true, 4, setStepValid);

  const handleConfigChange = (field: keyof typeof configurations, value: boolean) => {
    setValues({ configurations: { ...configurations, [field]: value } });
  };

  return (
    <div className="space-y-6 p-4">
      <div className={`grid grid-cols-1 gap-3 ${isEditing ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        <Item
          rounded="none"
          iconRounded="none"
          hoverCorners
          size="sm"
          padding="sm"
          layout="horizontal"
          icon={<Star className="h-5 w-5" />}
          iconVariant="primary"
          label={t("featuredLabel")}
          description={t("featuredDescription")}
          interactive
          hover="primary"
          selected={isFeatured}
          onClick={() => handleConfigChange("isFeatured", !isFeatured)}
        />
        <Item
          rounded="none"
          iconRounded="none"
          hoverCorners
          size="sm"
          padding="sm"
          layout="horizontal"
          icon={<Sparkles className="h-5 w-5" />}
          iconVariant="primary"
          label={t("isNewLabel")}
          description={t("isNewDescription")}
          interactive
          hover="primary"
          selected={isNew}
          onClick={() => handleConfigChange("isNew", !isNew)}
        />
        {isEditing && (
          <Item
            rounded="none"
            iconRounded="none"
            hoverCorners
            size="sm"
            padding="sm"
            layout="horizontal"
            icon={<Megaphone className="h-5 w-5" />}
            iconVariant="primary"
            label={t("allowPromotionsLabel")}
            description={t("allowPromotionsDescription")}
            interactive
            hover="primary"
            selected={allowPromotions}
            onClick={() => handleConfigChange("allowPromotions", !allowPromotions)}
          />
        )}
      </div>
    </div>
  );
}
