import {
  Archive,
  CheckCircle2,
  Clock,
  DollarSign,
  FolderOpen,
  Globe,
  Layers,
  Package,
  Percent,
  Sparkles,
  Star,
  Tag,
  Warehouse,
} from "lucide-react";

import { Badge } from "@/features/global/components/badge/badge";
import { BadgeOverflowList } from "@/features/global/components/details-card/badge-overflow-list";
import { DetailsCard } from "@/features/global/components/details-card/details-card";
import { DetailsItem } from "@/features/global/components/details-card/details-item";
import { ProductExpiryToggle } from "@/features/products/components/admin-detail/product-expiry-toggle";
import { DetailsSection } from "@/features/global/components/details-card/details-section";
import { formatCurrency } from "@/features/global/utils/format-currency";
import type { ProductDetailsCardProps } from "@/features/products/types/components";

export function ProductDetailsCard({ product, activitySlot }: ProductDetailsCardProps) {
  const statusLabel =
    product.status === "ACTIVE"
      ? "Activo"
      : product.status === "DRAFT"
        ? "Borrador"
        : "Archivado";

  const statusIcon =
    product.status === "ACTIVE" ? (
      <CheckCircle2 className="size-3.5" />
    ) : product.status === "DRAFT" ? (
      <Clock className="size-3.5" />
    ) : (
      <Archive className="size-3.5" />
    );

  const isSinglePrice = product.priceRange.min === product.priceRange.max;
  const priceDisplay = isSinglePrice
    ? formatCurrency(product.priceRange.min)
    : `${formatCurrency(product.priceRange.min)} – ${formatCurrency(product.priceRange.max)}`;

  return (
    <DetailsCard
      className="h-full"
      icon={<Layers className="size-4" />}
      title="Product Details"
      subheaderSlot={activitySlot}
      badge={
        <Badge variant="outline" size="sm">
          {statusLabel}
        </Badge>
      }
      entityTitle={product.name}
      entitySubtitle={product.description}
      metaLabel="Total Stock"
      metaValue={`${product.totalStock} u.`}
    >
      {/* Identidad */}
      <DetailsSection title="Identidad" first>
        <DetailsItem
          icon={
            product.isDigital ? (
              <Globe className="size-3.5" />
            ) : (
              <Package className="size-3.5" />
            )
          }
          iconVariant="primary"
          label="Tipo"
          value={product.isDigital ? "Digital" : "Físico"}
        />
        <DetailsItem
          icon={statusIcon}
          iconVariant={product.status === "ACTIVE" ? "primary" : "muted"}
          label="Estado"
          value={statusLabel}
        />
        {product.brand && (
          <DetailsItem
            icon={<Tag className="size-3.5" />}
            iconVariant="primary"
            label="Marca"
            value={product.brand}
          />
        )}
      </DetailsSection>

      {/* Variantes & Precios */}
      {product.variants.length > 0 && (
        <DetailsSection title="Variantes y precios">
          <DetailsItem
            icon={<DollarSign className="size-3.5" />}
            iconVariant="primary"
            label="Precio"
            value={priceDisplay}
          />
          {product.attributes.map((attr) => (
            <DetailsItem
              key={attr.id}
              icon={<Layers className="size-3.5" />}
              iconVariant="muted"
              label={attr.name}
              value={
                <BadgeOverflowList
                  values={attr.values.map((v) => v.value)}
                  max={3}
                />
              }
            />
          ))}
        </DetailsSection>
      )}

      {/* Categorías y etiquetas */}
      <DetailsSection title="Categorías y etiquetas">
        <DetailsItem
          icon={<FolderOpen className="size-3.5" />}
          iconVariant="muted"
          label="Categorías"
          value={
            <span className="text-muted-foreground/60 italic text-xs">
              Sin categorías
            </span>
          }
        />
        <DetailsItem
          icon={<Tag className="size-3.5" />}
          iconVariant="muted"
          label="Etiquetas"
          value={
            <span className="text-muted-foreground/60 italic text-xs">
              Sin etiquetas
            </span>
          }
        />
      </DetailsSection>

      {/* Configuración */}
      <DetailsSection title="Configuración">
        <DetailsItem
          icon={<Warehouse className="size-3.5" />}
          iconVariant={product.trackInventory ? "primary" : "muted"}
          label="Inventario"
          value={product.trackInventory ? "Rastreado" : "Sin rastreo"}
        />
        <DetailsItem
          icon={<Percent className="size-3.5" />}
          iconVariant={product.allowPromotions ? "primary" : "muted"}
          label="Promociones"
          value={product.allowPromotions ? "Activo" : "Inactivo"}
        />
        <DetailsItem
          icon={<Star className="size-3.5" />}
          iconVariant={product.isFeatured ? "primary" : "muted"}
          label="Destacado"
          value={product.isFeatured ? "Sí" : "No"}
        />
        <DetailsItem
          icon={<Sparkles className="size-3.5" />}
          iconVariant={product.isNew ? "primary" : "muted"}
          label="Nuevo"
          value={product.isNew ? "Sí" : "No"}
        />
        <DetailsItem
          icon={<Tag className="size-3.5" />}
          iconVariant={product.isOnSale ? "primary" : "muted"}
          label="En oferta"
          value={product.isOnSale ? "Sí" : "No"}
        />
      </DetailsSection>

      {/* Expiry tracking — interactive client island */}
      <DetailsSection title="Vencimiento">
        <ProductExpiryToggle
          productId={product.id}
          initialTracksExpiry={product.tracksExpiry ?? false}
          initialExpiryAlertDaysOverride={product.expiryAlertDaysOverride ?? null}
        />
      </DetailsSection>
    </DetailsCard>
  );
}
