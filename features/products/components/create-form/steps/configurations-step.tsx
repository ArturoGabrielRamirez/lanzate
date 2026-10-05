"use client";

import { Package, Sparkles, Star, Megaphone } from "lucide-react";
import { useTranslations } from "next-intl";

import { Item } from "@/features/global/components/item/item";
import { useStepValidation } from "@/features/global/multi-step-form/hooks";
import { useCreateProductContext } from "@/features/products/hooks";

/**
 * ConfigurationsStep - Step 5 of product creation
 *
 * Handles product configuration flags (inventory, featured, isNew, isOnSale, allowPromotions).
 * Expiry tracking toggle moved to OptionsVariantsStep (step 3), next to stock.
 */
export function ConfigurationsStep() {
  const t = useTranslations("products.create.steps.configurations");
  const { values, setValues, setStepValid } = useCreateProductContext();
  const { configurations } = values;
  const { trackInventory, isFeatured, isNew, allowPromotions } = configurations;

  // Step is always valid (all settings have defaults)
  useStepValidation(true, 5, setStepValid);

  const handleConfigChange = (field: keyof typeof configurations, value: boolean) => {
    setValues({ configurations: { ...configurations, [field]: value } });
  };

  return (
    <div className="space-y-6 p-4">
      <div className="grid grid-cols-2 gap-3">
        <Item
          layout="horizontal"
          size="md"
          icon={<Package className="h-5 w-5" />}
          iconVariant="primary"
          label={t("inventoryLabel")}
          description={t("inventoryDescription")}
          interactive
          hover="primary"
          selected={trackInventory}
          onClick={() => handleConfigChange("trackInventory", !trackInventory)}
        />
        <Item
          layout="horizontal"
          size="md"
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
          layout="horizontal"
          size="md"
          icon={<Sparkles className="h-5 w-5" />}
          iconVariant="primary"
          label={t("isNewLabel")}
          description={t("isNewDescription")}
          interactive
          hover="primary"
          selected={isNew}
          onClick={() => handleConfigChange("isNew", !isNew)}
        />
        <Item
          layout="horizontal"
          size="md"
          icon={<Megaphone className="h-5 w-5" />}
          iconVariant="primary"
          label={t("allowPromotionsLabel")}
          description={t("allowPromotionsDescription")}
          interactive
          hover="primary"
          selected={allowPromotions}
          onClick={() => handleConfigChange("allowPromotions", !allowPromotions)}
        />
      </div>
    </div>
  );
}
