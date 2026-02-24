"use client";

import { Package, Sparkles, Tag, Star, Megaphone } from "lucide-react";

import { Item } from "@/features/global/components/item/item";
import { useStepValidation } from "@/features/global/multi-step-form/hooks";
import { useCreateProductContext } from "@/features/products/hooks";

/**
 * ConfigurationsStep - Step 5 of product creation
 *
 * Handles product configuration flags:
 * - Inventory tracking
 * - Featured product
 * - New product badge
 * - On sale badge
 * - Allow promotions
 */
export function ConfigurationsStep() {
  const { values, setValues, setStepValid } = useCreateProductContext();
  const { configurations } = values;
  const {
    trackInventory,
    isFeatured,
    isNew,
    isOnSale,
    allowPromotions,
  } = configurations;

  // Step is always valid (all settings have defaults)
  useStepValidation(true, 5, setStepValid);

  /**
   * Update a configuration flag
   */
  const handleConfigChange = (
    field: keyof typeof configurations,
    value: boolean
  ) => {
    setValues({
      configurations: {
        ...configurations,
        [field]: value,
      },
    });
  };

  return (
    <div className="space-y-6 p-4">
      <div className="space-y-2">
        <h2 className="text-xl font-semibold">Configuraciones</h2>
        <p className="text-sm text-muted-foreground">
          Configura las opciones adicionales del producto.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Item
          layout="horizontal"
          size="md"
          icon={<Package className="h-5 w-5" />}
          iconVariant="primary"
          label="Control de inventario"
          description="Rastrea la cantidad disponible de este producto."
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
          label="Producto destacado"
          description="Muestra este producto en secciones destacadas."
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
          label="Marcar como nuevo"
          description='Muestra un badge de "Nuevo" en el producto.'
          interactive
          hover="primary"
          selected={isNew}
          onClick={() => handleConfigChange("isNew", !isNew)}
        />
        <Item
          layout="horizontal"
          size="md"
          icon={<Tag className="h-5 w-5" />}
          iconVariant="primary"
          label="En oferta"
          description='Muestra un badge de "Oferta" en el producto.'
          interactive
          hover="primary"
          selected={isOnSale}
          onClick={() => handleConfigChange("isOnSale", !isOnSale)}
        />
        <Item
          layout="horizontal"
          size="md"
          icon={<Megaphone className="h-5 w-5" />}
          iconVariant="primary"
          label="Permitir promociones"
          description="Permite que este producto participe en promociones."
          interactive
          hover="primary"
          selected={allowPromotions}
          onClick={() => handleConfigChange("allowPromotions", !allowPromotions)}
        />
      </div>
    </div>
  );
}
