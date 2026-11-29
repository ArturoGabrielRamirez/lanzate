'use client';

import { Text } from '@/features/global/components/typography/text/text';
import { formatDisplayDate } from '@/features/global/utils/format-display-date';
import { BatchReportChip } from '@/features/product-expiry/components/batch-report-chip';
import { BatchRowActions } from '@/features/product-expiry/components/batch-row-actions';
import { ExpiryStatusBadge } from '@/features/product-expiry/components/expiry-status-badge';
import { EXPIRY_DATE_TIME_ZONE } from '@/features/product-expiry/constants/defaults';
import type { BatchSubRowProps } from '@/features/product-expiry/types';
import { getVariantDisplayLabel } from '@/features/product-expiry/utils/get-variant-display-label';
import { variantDisplaySku } from '@/features/products/utils/variant-display-sku';
import { Link } from '@/i18n/navigation';

/** One lot of a tracked product, as a line of the lots table (tablet and computer). */
export function BatchSubRow({ batch, storeId, subdomain, isOwnerOrAdmin }: BatchSubRowProps) {
  return (
    <tr className="border-t border-border/40 hover:bg-muted/20 transition-colors">
      <td className="py-2 pl-3 pr-2 text-xs font-mono text-foreground/70">
        {batch.batchCode ?? <span className="text-muted-foreground select-none">—</span>}
      </td>
      <td className="py-2 px-2 text-xs text-foreground/70 text-right tabular-nums">
        {batch.quantity} u.
      </td>
      <td className="py-2 px-2 text-xs text-foreground/70 whitespace-nowrap tabular-nums">
        {formatDisplayDate(batch.expiryDate, EXPIRY_DATE_TIME_ZONE)}
      </td>
      <td className="py-2 px-2 text-xs">
        {batch.variant ? (
          <Link
            href={`/stores/${subdomain}/products/${batch.productId}/variants/${batch.variant.id}`}
            className="group inline-flex flex-col leading-tight"
          >
            <span className="text-foreground/80 group-hover:text-foreground group-hover:underline underline-offset-2">
              {getVariantDisplayLabel(batch.variant)}
            </span>
            <Text as="span" size="2xs" mono>{variantDisplaySku(batch.variant)}</Text>
          </Link>
        ) : (
          <span className="text-muted-foreground select-none">—</span>
        )}
      </td>
      <td className="py-2 px-2 text-xs text-foreground/70">
        {batch.branchName}
      </td>
      <td className="py-2 px-2">
        <div className="flex flex-wrap items-center gap-1">
          <ExpiryStatusBadge status={batch.expiryStatus} />
          <BatchReportChip batch={batch} />
        </div>
      </td>
      <td className="py-2 px-2 text-right">
        <BatchRowActions
          batch={batch}
          storeId={storeId}
          subdomain={subdomain}
          isOwnerOrAdmin={isOwnerOrAdmin}
        />
      </td>
    </tr>
  );
}
