import {
  AlertTriangle,
  Building2,
  DollarSign,
  Hash,
  Layers,
  Package,
  Pencil,
  Percent,
  Tag,
  XCircle,
} from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { CopyButton } from "@/features/global/components/button/copy-button";
import { DetailsCard } from "@/features/global/components/details-card/details-card";
import { DetailsCardBadges } from "@/features/global/components/details-card/details-card-badges";
import { DetailsItem } from "@/features/global/components/details-card/details-item";
import { DetailsSection } from "@/features/global/components/details-card/details-section";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { EditVariantDialog } from "@/features/products/components/variant-form/edit-variant-dialog";
import {
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_STATUS_MESSAGES,
  VARIANT_DETAIL_MESSAGES,
} from "@/features/products/constants";
import type { VariantDetailsCardProps } from "@/features/products/types/components";
import { getInventoryStatus, productStatusBadgeVariant } from "@/features/products/utils";

export async function VariantDetailsCard({ variant, subheaderSlot }: VariantDetailsCardProps) {
  const t = await getTranslations();

  const editTooltip = t(PRODUCT_CARD_ROW_MESSAGES.EDIT);

  /** Opens the flat EditVariantDialog (pricing, SKU, barcode) — reused for every editable row below. */
  const editTrigger = () => (
    <EditVariantDialog
      variantId={variant.id}
      storeId={variant.product.storeId}
      productId={variant.product.id}
      trigger={
        <Button size="icon-sm" variant="ghost" aria-label={editTooltip} className="size-6">
          <Pencil className="size-3.5" />
        </Button>
      }
    />
  );

  const branchCount = variant.inventory.length;
  const lowStockBranches = variant.inventory.filter(
    (i) => getInventoryStatus(i.quantity) === "LOW_STOCK",
  ).length;
  const outOfStockBranches = variant.inventory.filter(
    (i) => getInventoryStatus(i.quantity) === "OUT_OF_STOCK",
  ).length;

  return (
    <DetailsCard
      className="h-full"
      icon={<Tag className="size-4" />}
      title={t(VARIANT_DETAIL_MESSAGES.DETAILS_CARD_TITLE)}
      subheaderSlot={subheaderSlot}
      badge={
        <DetailsCardBadges>
          <Badge variant={productStatusBadgeVariant(variant.product.status)} size="sm">
            {t(PRODUCT_STATUS_MESSAGES[variant.product.status])}
          </Badge>
        </DetailsCardBadges>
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
          iconVariant="primary"
          label="SKU"
          value={
            <div className="flex items-center gap-1">
              <span>{variant.sku}</span>
              <CopyButton value={variant.sku} variant="outline" size="icon-xs" />
            </div>
          }
          editTrigger={editTrigger()}
          className="dark:bg-primary/10"
        />
        <DetailsItem
          icon={<Hash className="size-3.5" />}
          iconVariant={variant.barcode ? "primary" : "muted"}
          label={t(VARIANT_DETAIL_MESSAGES.BARCODE_LABEL)}
          value={
            variant.barcode ? (
              <div className="flex items-center gap-1">
                <span className="font-mono">{variant.barcode}</span>
                <CopyButton value={variant.barcode} variant="outline" size="icon-xs" />
              </div>
            ) : (
              t(VARIANT_DETAIL_MESSAGES.NO_BARCODE)
            )
          }
          editTrigger={editTrigger()}
          className="dark:bg-primary/10"
        />
      </DetailsSection>

      {/* Precios */}
      <DetailsSection title={t(VARIANT_DETAIL_MESSAGES.PRICING_TITLE)}>
        <DetailsItem
          icon={<DollarSign className="size-3.5" />}
          iconVariant="primary"
          label={t(VARIANT_DETAIL_MESSAGES.PRICE_LABEL)}
          value={formatCurrency(variant.price)}
          editTrigger={editTrigger()}
          className="dark:bg-primary/10"
        />
        {variant.promotionalPrice != null && (
          <DetailsItem
            icon={<Percent className="size-3.5" />}
            iconVariant="primary"
            label={t(VARIANT_DETAIL_MESSAGES.PROMOTIONAL_PRICE_LABEL)}
            value={formatCurrency(variant.promotionalPrice)}
            editTrigger={editTrigger()}
            className="dark:bg-primary/10"
          />
        )}
        {variant.cost != null && (
          <DetailsItem
            icon={<Tag className="size-3.5" />}
            iconVariant="muted"
            label={t(VARIANT_DETAIL_MESSAGES.COST_LABEL)}
            value={formatCurrency(variant.cost)}
            editTrigger={editTrigger()}
            className="dark:bg-primary/10"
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
              className="dark:bg-primary/10"
            />
          ))}
        </DetailsSection>
      )}

      {/* Inventario */}
      <DetailsSection title={t(VARIANT_DETAIL_MESSAGES.INVENTORY_TITLE)}>
        <DetailsItem
          icon={<Building2 className="size-3.5" />}
          iconVariant="primary"
          label={t(VARIANT_DETAIL_MESSAGES.BRANCHES_LABEL)}
          value={`${branchCount}`}
          className="dark:bg-primary/10"
        />
        <DetailsItem
          icon={<AlertTriangle className="size-3.5" />}
          iconVariant={lowStockBranches > 0 ? "primary" : "muted"}
          label={t(VARIANT_DETAIL_MESSAGES.LOW_STOCK_LABEL)}
          value={`${lowStockBranches}`}
          className="dark:bg-primary/10"
        />
        <DetailsItem
          icon={<XCircle className="size-3.5" />}
          iconVariant={outOfStockBranches > 0 ? "primary" : "muted"}
          label={t(VARIANT_DETAIL_MESSAGES.OUT_OF_STOCK_LABEL)}
          value={`${outOfStockBranches}`}
          className="dark:bg-primary/10"
        />
        {variant.inventory.map((inv) => (
          <DetailsItem
            key={inv.branchId}
            icon={<Package className="size-3.5" />}
            iconVariant="muted"
            label={
              inv.isMain
                ? `${inv.branchName} · ${t(VARIANT_DETAIL_MESSAGES.MAIN_BRANCH_BADGE)}`
                : inv.branchName
            }
            value={`${inv.quantity} u.`}
            className="dark:bg-primary/10"
          />
        ))}
      </DetailsSection>
    </DetailsCard>
  );
}
