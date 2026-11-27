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
import { IndustrialDataTable } from "@/features/global/components/industrial-table";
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
  // One row per branch: with stock (a lots gap replaces the figure), without a stock row (open
  // branches that can load their first units) and branches that only have lots (stock 0)
  const stockRows = [
    ...variant.inventory.map((inv) => ({
      branchId: inv.branchId,
      branchName: inv.branchName,
      isMain: inv.isMain,
      quantity: inv.quantity as number | null,
      status: variant.isStockTracked ? getInventoryStatus(inv.quantity) : null,
      gap: gapByBranch.get(inv.branchId),
    })),
    ...(variant.isStockTracked
      ? variant.branchesWithoutStock.map((branch) => ({
          branchId: branch.branchId,
          branchName: branch.branchName,
          isMain: branch.isMain,
          quantity: null as number | null,
          status: null,
          gap: undefined,
        }))
      : []),
    ...variant.stockGaps
      .filter((gap) => !variant.inventory.some((inv) => inv.branchId === gap.branchId))
      .map((gap) => ({
        branchId: gap.branchId,
        branchName: gap.branchName,
        isMain: false,
        quantity: null as number | null,
        status: null,
        gap,
      })),
  ];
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
      title={t(VARIANT_DETAIL_MESSAGES.DETAILS_CARD_TITLE)}
      subheaderSlot={subheaderSlot}
      tiles={[
        {
          label: t(VARIANT_DETAIL_MESSAGES.BRANCHES_LABEL),
          value: storeBranchCount > branchCount ? t(INVENTORY_STATUS_MESSAGES.BRANCHES_OF, { count: branchCount, total: storeBranchCount }) : branchCount,
          icon: <Building2 className="size-3.5" />,
        },
        { label: t(VARIANT_DETAIL_MESSAGES.LOW_STOCK_LABEL), value: lowStockBranches, icon: <AlertTriangle className="size-3.5" />, highlight: lowStockBranches > 0 },
        { label: t(VARIANT_DETAIL_MESSAGES.OUT_OF_STOCK_LABEL), value: outOfStockBranches, icon: <XCircle className="size-3.5" />, highlight: outOfStockBranches > 0 },
      ]}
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

      {/* Inventario: one row per branch (with stock, without it, or only lots), and the pencil to adjust it */}
      {stockRows.length > 0 && (
      <DetailsSection title={t(VARIANT_DETAIL_MESSAGES.INVENTORY_TITLE)}>
        <IndustrialDataTable
          rows={stockRows}
          getRowKey={(row) => row.branchId}
          columns={[
            {
              id: "branch",
              header: t(VARIANT_DETAIL_MESSAGES.BRANCH_COLUMN),
              accessor: (row) =>
                row.isMain ? `${row.branchName} · ${t(VARIANT_DETAIL_MESSAGES.MAIN_BRANCH_BADGE)}` : row.branchName,
            },
            {
              id: "status",
              header: t(VARIANT_DETAIL_MESSAGES.STATUS_COLUMN),
              accessor: (row) => row.status,
              align: "left",
              cell: (_value, row) => {
                if (row.status === null) return "—";
                const variantByStatus = { IN_STOCK: "muted", LOW_STOCK: "warning", OUT_OF_STOCK: "destructive" } as const;
                const messageByStatus = {
                  IN_STOCK: INVENTORY_STATUS_MESSAGES.IN_STOCK,
                  LOW_STOCK: INVENTORY_STATUS_MESSAGES.LOW_STOCK,
                  OUT_OF_STOCK: INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK,
                } as const;
                return (
                  <Badge size="sm" variant={variantByStatus[row.status]}>
                    {t(messageByStatus[row.status])}
                  </Badge>
                );
              },
            },
            {
              id: "stock",
              header: t(VARIANT_DETAIL_MESSAGES.STOCK_COLUMN),
              accessor: (row) => row.branchId,
              cell: (_value, row) => {
                if (row.gap) return renderGap(row.gap);
                if (row.quantity === null) {
                  return branchStock(
                    row.branchId,
                    <Text as="span" size="inherit" tone="muted">{t(VARIANT_DETAIL_MESSAGES.NO_STOCK_IN_BRANCH)}</Text>,
                  );
                }
                return branchStock(row.branchId, `${row.quantity} u.`);
              },
            },
          ]}
        />
      </DetailsSection>
      )}
    </DetailsCard>
  );
}
