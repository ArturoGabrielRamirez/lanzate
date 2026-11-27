import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpDown,
  Box,
  Building2,
  Download,
  DollarSign,
  FileText,
  HardDrive,
  Hash,
  Layers,
  Link,
  Package,
  Pencil,
  Tag,
  Weight,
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
import { Text } from "@/features/global/components/typography/text/text";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { VariantStockAdjust } from "@/features/products/components/admin-detail/variant-stock-adjust";
import { EditVariantDialog } from "@/features/products/components/variant-form/edit-variant-dialog";
import {
  INVENTORY_STATUS_MESSAGES,
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_STATUS_MESSAGES,
  VARIANT_DETAIL_MESSAGES,
} from "@/features/products/constants";
import type { VariantDetailsCardProps } from "@/features/products/types/components";
import { getInventoryStatus, productStatusBadgeVariant } from "@/features/products/utils";

import type { ReactNode } from "react";

export async function VariantDetailsCard({ variant, subheaderSlot, subdomain, canManageStock }: VariantDetailsCardProps) {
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

  /**
   * The stock of one branch with its pencil: adjusting opens on that branch, so adding units to a
   * branch that has none yet is one click from the row that says so.
   */
  const branchStock = (branchId: string, content: ReactNode) => (
    <VariantStockAdjust
      variant={{ id: variant.id, sku: variant.sku, isStockTracked: variant.isStockTracked, tracksExpiry: variant.product.tracksExpiry, inventory: variant.inventory }}
      storeId={variant.product.storeId}
      subdomain={subdomain}
      productId={variant.product.id}
      canManageStock={canManageStock}
      initialBranchId={branchId}
    >
      {content}
    </VariantStockAdjust>
  );

  const branchCount = variant.inventory.length;
  // "1 of 2" when there are branches left without stock: it says there is somewhere else to load it
  const storeBranchCount = branchCount + (variant.isStockTracked ? variant.branchesWithoutStock.length : 0);
  // An unlimited variant never runs low or out, whatever its rows say
  const lowStockBranches = variant.isStockTracked
    ? variant.inventory.filter((i) => getInventoryStatus(i.quantity) === "LOW_STOCK").length
    : 0;
  const outOfStockBranches = variant.isStockTracked
    ? variant.inventory.filter((i) => getInventoryStatus(i.quantity) === "OUT_OF_STOCK").length
    : 0;
  const gapByBranch = new Map(variant.stockGaps.map((gap) => [gap.branchId, gap]));
  /** "10 u. · lotes 7" with a warning badge pointing to Vencimientos (bloque 2). */
  const renderGap = (gap: { stock: number; lots: number }) => (
    <span className="inline-flex items-center gap-1.5">
      {t(VARIANT_DETAIL_MESSAGES.BRANCH_LOTS_GAP, { stock: gap.stock, lots: gap.lots })}
      <Badge variant="warning" size="sm" tooltip={t(VARIANT_DETAIL_MESSAGES.BRANCH_LOTS_GAP_TOOLTIP)}>
        {t("store.productExpiry.stockGaps.badge")}
      </Badge>
    </span>
  );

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
      metaValue={variant.isStockTracked ? `${variant.totalStock} u.` : t(INVENTORY_STATUS_MESSAGES.UNLIMITED)}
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
        />
        <DetailsItem
          icon={<Hash className="size-3.5" />}
          iconVariant={variant.barcode ? "primary" : "muted"}
          label={t(VARIANT_DETAIL_MESSAGES.BARCODE_LABEL)}
          value={
            variant.barcode ? (
              <div className="flex items-center gap-1">
                <Text as="span" size="inherit" mono tone="inherit">{variant.barcode}</Text>
                <CopyButton value={variant.barcode} variant="outline" size="icon-xs" />
              </div>
            ) : (
              t(VARIANT_DETAIL_MESSAGES.NO_BARCODE)
            )
          }
          editTrigger={editTrigger()}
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
        />
        {variant.cost != null && (
          <DetailsItem
            icon={<Tag className="size-3.5" />}
            iconVariant="muted"
            label={t(VARIANT_DETAIL_MESSAGES.COST_LABEL)}
            value={formatCurrency(variant.cost)}
            editTrigger={editTrigger()}
          />
        )}
      </DetailsSection>

      {/* Físico o Archivo digital, según el tipo de producto */}
      {variant.product.isDigital ? (
        <DetailsSection title={t("products.editVariant.digitalSectionTitle")}>
          <DetailsItem
            icon={<Link className="size-3.5" />}
            iconVariant={variant.downloadUrl ? "primary" : "muted"}
            label={t("products.create.steps.typeSpecific.downloadUrlLabel")}
            value={variant.downloadUrl ?? t(VARIANT_DETAIL_MESSAGES.NOT_SET)}
            editTrigger={editTrigger()}
          />
          <DetailsItem
            icon={<FileText className="size-3.5" />}
            iconVariant={variant.fileName ? "primary" : "muted"}
            label={t("products.create.steps.typeSpecific.fileNameLabel")}
            value={variant.fileName ?? t(VARIANT_DETAIL_MESSAGES.NOT_SET)}
            editTrigger={editTrigger()}
          />
          {variant.fileSize != null && (
            <DetailsItem
              icon={<HardDrive className="size-3.5" />}
              iconVariant="primary"
              label={t("products.create.steps.typeSpecific.fileSizeLabel")}
              value={`${variant.fileSize} MB`}
              editTrigger={editTrigger()}
            />
          )}
          {variant.downloadLimit != null && (
            <DetailsItem
              icon={<Download className="size-3.5" />}
              iconVariant="primary"
              label={t("products.create.steps.typeSpecific.downloadLimitLabel")}
              value={`${variant.downloadLimit}`}
              editTrigger={editTrigger()}
            />
          )}
        </DetailsSection>
      ) : (
        <DetailsSection title={t("products.editVariant.physicalSectionTitle")}>
          <DetailsItem
            icon={<Weight className="size-3.5" />}
            iconVariant={variant.weight != null ? "primary" : "muted"}
            label={t("products.create.steps.typeSpecific.weightLabel")}
            value={
              variant.weight != null
                ? `${variant.weight} ${variant.weightUnit ?? ""}`
                : t(VARIANT_DETAIL_MESSAGES.NOT_SET)
            }
            editTrigger={editTrigger()}
          />
          <DetailsItem
            icon={<ArrowLeftRight className="size-3.5" />}
            iconVariant={variant.width != null ? "primary" : "muted"}
            label={t("products.create.steps.typeSpecific.widthLabel")}
            value={
              variant.width != null
                ? `${variant.width} ${variant.widthUnit ?? ""}`
                : t(VARIANT_DETAIL_MESSAGES.NOT_SET)
            }
            editTrigger={editTrigger()}
          />
          <DetailsItem
            icon={<ArrowUpDown className="size-3.5" />}
            iconVariant={variant.height != null ? "primary" : "muted"}
            label={t("products.create.steps.typeSpecific.heightLabel")}
            value={
              variant.height != null
                ? `${variant.height} ${variant.heightUnit ?? ""}`
                : t(VARIANT_DETAIL_MESSAGES.NOT_SET)
            }
            editTrigger={editTrigger()}
          />
          <DetailsItem
            icon={<Box className="size-3.5" />}
            iconVariant={variant.depth != null ? "primary" : "muted"}
            label={t("products.create.steps.typeSpecific.depthLabel")}
            value={
              variant.depth != null
                ? `${variant.depth} ${variant.depthUnit ?? ""}`
                : t(VARIANT_DETAIL_MESSAGES.NOT_SET)
            }
            editTrigger={editTrigger()}
          />
        </DetailsSection>
      )}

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

      {/* Inventario */}
      <DetailsSection title={t(VARIANT_DETAIL_MESSAGES.INVENTORY_TITLE)}>
        <DetailsItem
          icon={<Building2 className="size-3.5" />}
          iconVariant="primary"
          label={t(VARIANT_DETAIL_MESSAGES.BRANCHES_LABEL)}
          value={storeBranchCount > branchCount ? t(INVENTORY_STATUS_MESSAGES.BRANCHES_OF, { count: branchCount, total: storeBranchCount }) : `${branchCount}`}
          hideEditButton
        />
        <DetailsItem
          icon={<AlertTriangle className="size-3.5" />}
          iconVariant={lowStockBranches > 0 ? "primary" : "muted"}
          label={t(VARIANT_DETAIL_MESSAGES.LOW_STOCK_LABEL)}
          value={`${lowStockBranches}`}
          hideEditButton
        />
        <DetailsItem
          icon={<XCircle className="size-3.5" />}
          iconVariant={outOfStockBranches > 0 ? "primary" : "muted"}
          label={t(VARIANT_DETAIL_MESSAGES.OUT_OF_STOCK_LABEL)}
          value={`${outOfStockBranches}`}
          hideEditButton
        />
        {variant.inventory.map((inv) => {
          const gap = gapByBranch.get(inv.branchId);
          return (
            <DetailsItem
              key={inv.branchId}
              icon={gap ? <AlertTriangle className="size-3.5" /> : <Package className="size-3.5" />}
              iconVariant={gap ? "primary" : "muted"}
              label={
                inv.isMain
                  ? `${inv.branchName} · ${t(VARIANT_DETAIL_MESSAGES.MAIN_BRANCH_BADGE)}`
                  : inv.branchName
              }
              value={gap ? renderGap(gap) : branchStock(inv.branchId, `${inv.quantity} u.`)}
              hideEditButton
            />
          );
        })}
        {/* Open branches with no stock row: they say so, with the pencil to load the first units */}
        {variant.isStockTracked &&
          variant.branchesWithoutStock.map((branch) => (
            <DetailsItem
              key={branch.branchId}
              icon={<Package className="size-3.5" />}
              iconVariant="muted"
              label={branch.isMain ? `${branch.branchName} · ${t(VARIANT_DETAIL_MESSAGES.MAIN_BRANCH_BADGE)}` : branch.branchName}
              value={branchStock(branch.branchId, <span className="text-muted-foreground">{t(VARIANT_DETAIL_MESSAGES.NO_STOCK_IN_BRANCH)}</span>)}
              hideEditButton
            />
          ))}
        {/* Lots at a branch with no stock row (stock 0): the gap still shows */}
        {variant.stockGaps
          .filter((gap) => !variant.inventory.some((inv) => inv.branchId === gap.branchId))
          .map((gap) => (
            <DetailsItem
              key={gap.branchId}
              icon={<AlertTriangle className="size-3.5" />}
              iconVariant="primary"
              label={gap.branchName}
              value={renderGap(gap)}
              hideEditButton
            />
          ))}
      </DetailsSection>
    </DetailsCard>
  );
}
