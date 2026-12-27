import { Pencil } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { BadgeOverflowList } from "@/features/global/components/details-card/badge-overflow-list";
import { DetailsCard } from "@/features/global/components/details-card/details-card";
import { DetailsCardBadges } from "@/features/global/components/details-card/details-card-badges";
import { DetailsItem } from "@/features/global/components/details-card/details-item";
import { DetailsSection } from "@/features/global/components/details-card/details-section";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { ProductExpiryToggle } from "@/features/products/components/admin-detail/product-expiry-toggle";
import { VariantStockAdjust } from "@/features/products/components/admin-detail/variant-stock-adjust";
import { EditProductForm } from "@/features/products/components/edit-form/edit-product-form";
import {
  PRODUCT_CARD_ROW_MESSAGES,
  INVENTORY_STATUS_MESSAGES,
  PRODUCT_DETAIL_MESSAGES,
  PRODUCT_FORM_STEPS,
  PRODUCT_LIST_MESSAGES,
  PRODUCT_STATUS_MESSAGES,
  PRODUCT_UI_MESSAGES,
  VARIANT_DETAIL_MESSAGES,
} from "@/features/products/constants";
import type { ProductDetailsCardProps } from "@/features/products/types/components";
import { buildProductStockTiles } from "@/features/products/utils/build-product-stock-tiles";
import { isSimpleProductVariant } from "@/features/products/utils/is-simple-product-variant";
import { productStatusBadgeVariant } from "@/features/products/utils/product-status-display";

export async function ProductDetailsCard({
  product,
  activitySlot,
  subdomain,
  canManageStock = false,
  canEdit,
}: ProductDetailsCardProps) {
  const t = await getTranslations();

  const editTooltip = t(PRODUCT_CARD_ROW_MESSAGES.EDIT);

  /**
   * What each editable row gets: a pencil that opens just that section of the product (with Cancel
   * and Save, not the whole form), or no pencil at all when the user cannot edit products.
   */
  const editProps = (step: number) =>
    canEdit
      ? {
          editTrigger: (
            <EditProductForm
              productId={product.id}
              storeId={product.storeId}
              subdomain={subdomain}
              canManageStock={canManageStock}
              section={step}
              trigger={
                <Button size="icon-sm" variant="ghost" aria-label={editTooltip} className="size-6">
                  <Pencil className="size-3.5" />
                </Button>
              }
            />
          ),
        }
      : { hideEditButton: true };

  const statusLabel = t(PRODUCT_STATUS_MESSAGES[product.status]);

  const isSinglePrice = product.priceRange.min === product.priceRange.max;
  const priceDisplay = isSinglePrice
    ? formatCurrency(product.priceRange.min)
    : `${formatCurrency(product.priceRange.min)} – ${formatCurrency(product.priceRange.max)}`;

  const totalStockText = product.hasTrackedStock ? `${product.totalStock} u.` : t(INVENTORY_STATUS_MESSAGES.UNLIMITED);
  // The total is the stock of its only variant when the product is simple, so it can be changed from
  // here; with variants it is a sum, and each variant is adjusted in its own line of the variants tab
  const simpleVariant = product.variants.length === 1 && isSimpleProductVariant(true, product.variants[0].attributeValues)
    ? product.variants[0]
    : null;

  return (
    <DetailsCard
      className="h-full"
      title={t(PRODUCT_DETAIL_MESSAGES.DETAILS_CARD_TITLE)}
      subheaderSlot={activitySlot}
      // Stock figures as tiles (they were in the side card); price, variants and branches are in the summary card
      tiles={buildProductStockTiles(product, (key, values) => t(key as Parameters<typeof t>[0], values))}
      badge={
        <DetailsCardBadges>
          <Badge variant={productStatusBadgeVariant(product.status)} size="sm">
            {statusLabel}
          </Badge>
        </DetailsCardBadges>
      }
    >
      {/* Identidad */}
      <DetailsSection title={t(PRODUCT_DETAIL_MESSAGES.IDENTITY_TITLE)} first>
        <DetailsItem
          label={t(PRODUCT_DETAIL_MESSAGES.TYPE)}
          value={product.isDigital ? t(PRODUCT_UI_MESSAGES.DIGITAL) : t(PRODUCT_DETAIL_MESSAGES.PHYSICAL)}
          {...editProps(PRODUCT_FORM_STEPS.OPTIONS_VARIANTS)}
        />
        <DetailsItem
          muted={!(product.status === "ACTIVE")}
          label={t(PRODUCT_LIST_MESSAGES.COLUMN_STATUS)}
          value={statusLabel}
          {...editProps(PRODUCT_FORM_STEPS.BASIC_INFO)}
        />
        {product.brand && (
          <DetailsItem
            label={t(PRODUCT_CARD_ROW_MESSAGES.BRAND)}
            value={product.brand}
            {...editProps(PRODUCT_FORM_STEPS.BASIC_INFO)}
          />
        )}
      </DetailsSection>

      {/* Variantes & Precios */}
      {product.variants.length > 0 && (
        <DetailsSection title={t(PRODUCT_DETAIL_MESSAGES.VARIANTS_PRICING_TITLE)}>
          <DetailsItem
            label={t(VARIANT_DETAIL_MESSAGES.PRICE_LABEL)}
            value={priceDisplay}
            {...editProps(PRODUCT_FORM_STEPS.OPTIONS_VARIANTS)}
          />
          {/* The stock of a simple product is adjusted from here (it used to be the meta of the card header) */}
          {simpleVariant && (
            <DetailsItem
              label={t(PRODUCT_DETAIL_MESSAGES.TOTAL_STOCK)}
              value={
                <VariantStockAdjust
                  pencilAlign="start"
                  variant={simpleVariant}
                  storeId={product.storeId}
                  subdomain={subdomain}
                  productId={product.id}
                  canManageStock={canManageStock}
                  canEdit={canEdit}
                  explainLocked
                >
                  <span>{totalStockText}</span>
                </VariantStockAdjust>
              }
              hideEditButton
            />
          )}
          {product.attributes.map((attr) => (
            <DetailsItem
              key={attr.id}
              label={attr.name}
              value={
                <BadgeOverflowList
                  values={attr.values.map((v) => v.value)}
                  max={3}
                />
              }
              {...editProps(PRODUCT_FORM_STEPS.OPTIONS_VARIANTS)}
            />
          ))}
        </DetailsSection>
      )}

      {/* Categorías y etiquetas */}
      <DetailsSection title={t(PRODUCT_DETAIL_MESSAGES.CATEGORIES_TAGS_TITLE)}>
        <DetailsItem
          label={t(PRODUCT_DETAIL_MESSAGES.CATEGORIES)}
          value={
            <span className="text-muted-foreground/60 italic text-xs">
              {t(PRODUCT_DETAIL_MESSAGES.NO_CATEGORIES)}
            </span>
          }
        />
        <DetailsItem
          label={t(PRODUCT_DETAIL_MESSAGES.TAGS)}
          value={
            <span className="text-muted-foreground/60 italic text-xs">
              {t(PRODUCT_DETAIL_MESSAGES.NO_TAGS)}
            </span>
          }
        />
      </DetailsSection>

      {/* Configuración */}
      <DetailsSection title={t(PRODUCT_UI_MESSAGES.STEP_CONFIGURATIONS)}>
        <DetailsItem
          label={t(PRODUCT_DETAIL_MESSAGES.TRACK_INVENTORY)}
          // "Stock ilimitado" is per variant: counted when any variant counts it
          value={product.hasTrackedStock ? t(PRODUCT_DETAIL_MESSAGES.TRACKED) : t(PRODUCT_DETAIL_MESSAGES.NOT_TRACKED)}
          {...editProps(PRODUCT_FORM_STEPS.OPTIONS_VARIANTS)}
        />
        <DetailsItem
          label={t(PRODUCT_DETAIL_MESSAGES.ALLOW_PROMOTIONS)}
          value={product.allowPromotions ? t(PRODUCT_STATUS_MESSAGES.ACTIVE) : t(PRODUCT_DETAIL_MESSAGES.INACTIVE)}
          {...editProps(PRODUCT_FORM_STEPS.CONFIGURATIONS)}
        />
        <DetailsItem
          label={t(PRODUCT_UI_MESSAGES.FEATURED)}
          value={product.isFeatured ? t(PRODUCT_DETAIL_MESSAGES.YES) : t(PRODUCT_DETAIL_MESSAGES.NO)}
          {...editProps(PRODUCT_FORM_STEPS.CONFIGURATIONS)}
        />
        <DetailsItem
          label={t(PRODUCT_UI_MESSAGES.NEW)}
          value={product.isNew ? t(PRODUCT_DETAIL_MESSAGES.YES) : t(PRODUCT_DETAIL_MESSAGES.NO)}
          {...editProps(PRODUCT_FORM_STEPS.CONFIGURATIONS)}
        />
      </DetailsSection>

      {/* Expiry tracking — interactive client island */}
      <DetailsSection title={t('products.detail.expiryTitle')}>
        <ProductExpiryToggle
          productId={product.id}
          subdomain={subdomain}
          initialTracksExpiry={product.tracksExpiry ?? false}
          initialExpiryAlertDaysOverride={product.expiryAlertDaysOverride ?? null}
        />
      </DetailsSection>
    </DetailsCard>
  );
}
