/**
 * The SKU to show for a variant. Archiving a variant frees its SKU (it's
 * unique across the whole database): the column is rewritten to
 * `<sku>~del~<id>` and the original is kept in `deletedSku`
 * (archiveVariantsData). Screens that can show an archived variant — lots,
 * old orders, activity log, promos — show the original, never the rewritten
 * one. agent-os/audits/sales-bajo-archived-variant-stock.md
 */
export function variantDisplaySku(variant: { sku: string; deletedSku?: string | null }): string {
  return variant.deletedSku ?? variant.sku;
}
