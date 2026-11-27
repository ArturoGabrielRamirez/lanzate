"use client";

import { Download, FileCheck2, Layers, ShieldAlert, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";

import { Badge } from "@/features/global/components/badge/badge";
import { BaseCardContent, BaseCardHeader } from "@/features/global/components/base-card";
import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Button } from "@/features/global/components/button/button";
import {
  IndustrialTableHeader,
  IndustrialTableRow,
  IndustrialTableShell,
} from "@/features/global/components/industrial-table";
import { StatTile } from "@/features/global/components/stat-tile/stat-tile";
import { Text } from "@/features/global/components/typography/text/text";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { ImportIssueList } from "@/features/product-import/components/import-issue-list";
import { IMPORT_PREVIEW_PRODUCTS, IMPORT_PREVIEW_ROW_GRID_CLASSNAME } from "@/features/product-import/constants/product-import-ui.constants";
import type { ImportPreviewStepProps } from "@/features/product-import/types/product-import-ui.types";
import { summarizeImportProduct } from "@/features/product-import/utils/summarize-import-product";

/** Second step: what the file will create, which rows will be left out and why, before anything is written. */
export function ImportPreviewStep({
  fileName,
  result,
  context,
  branchName,
  errorRows,
  warningRows,
  onDownloadReport,
}: ImportPreviewStepProps) {
  const t = useTranslations("productImport.ui");
  const shown = result.products.slice(0, IMPORT_PREVIEW_PRODUCTS);
  const hiddenProducts = result.products.length - shown.length;
  const variantCount = result.products.reduce((total, product) => total + product.variants.length, 0);
  const exceedsPlan = result.products.length > context.remaining;
  const hasReport = errorRows.length + warningRows.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Text size="caption" truncate>{fileName}</Text>
        {result.platform === "tiendanube" && <Badge variant="info" size="sm">{t("platformTiendanube")}</Badge>}
      </div>
      {result.platform === "tiendanube" && <Text size="caption">{t("platformTiendanubeHint")}</Text>}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatTile icon={<FileCheck2 className="size-5" />} label={t("statProducts")} value={result.products.length} highlight />
        <StatTile icon={<Layers className="size-5" />} label={t("statVariants")} value={variantCount} />
        <StatTile icon={<ShieldAlert className="size-5" />} label={t("statErrors")} value={errorRows.length} />
        <StatTile icon={<TriangleAlert className="size-5" />} label={t("statWarnings")} value={warningRows.length} />
      </div>

      {result.products.length === 0 ? (
        <BaseSurface variant="destructive" padding="md" rounded="none" role="alert" className="text-sm">
          {t("nothingToImport")}
        </BaseSurface>
      ) : (
        <>
          {exceedsPlan && (
            <BaseSurface variant="warning" padding="sm" rounded="none" role="status" className="text-sm">
              {t("exceedsPlan", { count: result.products.length, remaining: context.remaining })}
            </BaseSurface>
          )}

          <IndustrialTableShell>
            <IndustrialTableHeader
              gridClassName={IMPORT_PREVIEW_ROW_GRID_CLASSNAME}
              columns={[
                { key: "name", label: t("tableName") },
                { key: "variants", label: t("tableVariants") },
                { key: "price", label: t("tablePrice") },
                { key: "stock", label: t("tableStock") },
              ]}
            />
            <div className="divide-y divide-border">
              {shown.map((product) => {
                const summary = summarizeImportProduct(product);
                const price =
                  summary.minPrice === summary.maxPrice
                    ? formatCurrency(summary.minPrice)
                    : `${formatCurrency(summary.minPrice)} – ${formatCurrency(summary.maxPrice)}`;

                const stockText =
                  summary.unlimitedVariantCount === summary.variantCount
                    ? t("stockUnlimited")
                    : summary.unlimitedVariantCount > 0
                      ? t("stockPlusUnlimited", { count: summary.totalStock })
                      : String(summary.totalStock);

                const skuLine =
                  summary.variantCount === 1
                    ? t(summary.generatedSkuCount === 1 ? "skuSingleGenerated" : "skuSingle", { sku: summary.firstSku })
                    : summary.generatedSkuCount > 0
                      ? t("skuGeneratedCount", { count: summary.generatedSkuCount })
                      : null;

                return (
                  <IndustrialTableRow key={product.slug} gridClassName={IMPORT_PREVIEW_ROW_GRID_CLASSNAME}>
                    <BaseCardHeader
                      className="min-w-0"
                      title={<span className="block truncate text-sm font-medium">{product.name}</span>}
                      description={
                        <span className="flex flex-col">
                          {skuLine && <span className="truncate">{skuLine}</span>}
                          <span className="md:hidden">
                            {t("rowSummary", { variants: summary.variantCount, price, stock: stockText })}
                          </span>
                        </span>
                      }
                    />
                    <BaseCardContent className="hidden items-center justify-center font-mono text-sm md:flex">
                      {summary.variantCount}
                    </BaseCardContent>
                    <BaseCardContent className="hidden items-center justify-center text-sm md:flex">{price}</BaseCardContent>
                    <BaseCardContent className="hidden items-center justify-center font-mono text-sm md:flex">
                      {stockText}
                    </BaseCardContent>
                  </IndustrialTableRow>
                );
              })}
            </div>
          </IndustrialTableShell>
          {hiddenProducts > 0 && <Text size="caption">{t("moreProducts", { count: hiddenProducts })}</Text>}

          <Text size="caption">
            {branchName ? t("draftNoteBranch", { branch: branchName }) : t("draftNote")}
          </Text>
        </>
      )}

      {result.ignoredColumns.length > 0 && (
        <BaseSurface variant="info" padding="sm" rounded="none" className="flex flex-col gap-1 text-xs">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{t("ignoredTitle")}</p>
          <Text size="inherit" tone="inherit">{result.ignoredColumns.map((column) => column.header).join(", ")}</Text>
          {result.ignoredColumns.some((column) => column.reason === "PROMOTIONAL_PRICE") && (
            <Text size="inherit" tone="muted">{t("ignoredPromotional")}</Text>
          )}
        </BaseSurface>
      )}

      <ImportIssueList title={t("issuesTitle")} rows={errorRows} tone="danger" />
      <ImportIssueList title={t("warningsTitle")} rows={warningRows} tone="warning" />

      {hasReport && (
        <Button
          type="button"
          variant="link"
          size="xs"
          startIcon={<Download className="size-3.5" />}
          className="h-auto self-start p-0"
          onClick={onDownloadReport}
        >
          {t("downloadReport")}
        </Button>
      )}
    </div>
  );
}
