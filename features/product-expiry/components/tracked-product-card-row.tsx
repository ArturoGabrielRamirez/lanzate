'use client';

import { BellOff, Package, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Avatar } from '@/features/global/components/avatar/avatar';
import {
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { ExpandToggleButton } from '@/features/global/components/button/expand-toggle-button';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { RowActions } from '@/features/global/components/row-actions/row-actions';
import { Text } from '@/features/global/components/typography/text/text';
import { ROW_ACTION_BUTTON_SIZE, ROW_ACTION_BUTTON_VARIANT } from '@/features/global/constants/row-actions.constants';
import { handleDisableExpiryTrackingAction } from '@/features/product-expiry/actions/handle-disable-expiry-tracking.action';
import { AlertDaysEditor } from '@/features/product-expiry/components/alert-days-editor';
import { BatchItemRow } from '@/features/product-expiry/components/batch-item-row';
import { BatchSubRow } from '@/features/product-expiry/components/batch-sub-row';
import { ExpiryStatusBadge } from '@/features/product-expiry/components/expiry-status-badge';
import { ProductNotSellableBadge } from '@/features/product-expiry/components/product-not-sellable-badge';
import { StockGapBadge } from '@/features/product-expiry/components/stock-gap-badge';
import { StockLotGapsPanel } from '@/features/product-expiry/components/stock-lot-gaps-panel';
import { EXPIRY_TRACKED_ROW_GRID_CLASSNAME, STATUS_LEFT_BORDER } from '@/features/product-expiry/constants';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import type { TrackedProductCardRowProps } from '@/features/product-expiry/types';
import { cn } from '@/features/shadcn/utils/cn';
import { Link } from '@/i18n/navigation';

/**
 * One tracked product of the expiry list: name (with its not-sellable tag), active lots, worst
 * status, the alert days and the row actions (RowActions: "Agregar lote", and "Desactivar
 * seguimiento" as the destructive one, disabled with its reason while the product has active
 * lots). The expand toggle opens the panel with the stock ↔ lots gaps and the lots themselves (a
 * table on tablet and computer, small panels on a phone), each with its own actions.
 */
export function TrackedProductCardRow({
  product,
  subdomain,
  isOwnerOrAdmin,
  canManageStock,
  onAddBatch,
}: TrackedProductCardRowProps) {
  const t = useTranslations('store.productExpiry.trackedSection');
  const tGlobal = useTranslations();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  // Open by default to show the lots; a product with nothing inside (no lots and no stock ↔ lots
  // gap) starts folded so it doesn't take height
  const [expanded, setExpanded] = useState(product.batches.length > 0 || product.stockGaps.length > 0);
  const batchesLabel = `${product.activeBatchCount} ${t('columns.batches').toLowerCase()}`;

  function handleDisable() {
    startTransition(async () => {
      const toastId = toast.loading(t('disablingTracking'));
      const result = await handleDisableExpiryTrackingAction(subdomain, product.id);

      if (result.hasError) {
        toast.error(tGlobal(result.message ?? PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED), { id: toastId });
        return;
      }

      toast.success(tGlobal(PRODUCT_EXPIRY_SUCCESS_MESSAGES.TRACKING_DISABLED), { id: toastId });
      router.refresh();
    });
  }

  function handleCardClick(event: React.MouseEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;

    // Deja pasar los clicks sobre elementos interactivos
    // (link del nombre, botones de acciones, editor de días, etc.)
    if (target.closest('a, button, input, select, textarea, [role="button"], [role="link"]')) {
      return;
    }

    // Los clicks dentro del panel de lotes no colapsan la fila:
    // evita colapsos accidentales al seleccionar texto o usar la tabla.
    if (target.closest('[data-slot="base-card-expandable"]')) {
      return;
    }

    // El contenido de los DropDrawer (acciones de la fila y de cada lote) se renderiza en un
    // portal — sus items no son <button>/[role="button"] (son [role="menuitem"] del Radix
    // subyacente), así que el check de arriba no los cubre. Sin este chequeo, clickear
    // "Editar reporte"/"Ver reporte" etc. colapsaba la fila por error.
    if (target.closest('[data-slot="drop-drawer-content"]')) {
      return;
    }

    // No togglear si el usuario venía seleccionando texto
    if (window.getSelection()?.toString()) {
      return;
    }

    setExpanded((v) => !v);
  }

  return (
    <IndustrialTableRow
      gridClassName={EXPIRY_TRACKED_ROW_GRID_CLASSNAME}
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
      onClick={handleCardClick}
      className={cn('cursor-pointer', STATUS_LEFT_BORDER[product.worstStatus])}
    >
      <BaseCardHeader
        icon={
          <Avatar shape="square" alt={product.name} fallback={<Package className="h-5 w-5 text-muted-foreground" />} />
        }
        title={
          <div className="flex min-w-0 flex-col">
            <div className="flex min-w-0 items-center gap-1.5">
              <Link
                href={`/stores/${subdomain}/products/${product.id}`}
                className="block truncate hover:underline underline-offset-2"
              >
                {product.name}
              </Link>
              <ProductNotSellableBadge status={product.status} />
            </div>
            <span className="text-xs text-muted-foreground tabular-nums md:hidden">{batchesLabel}</span>
          </div>
        }
        meta={
          <div className="flex shrink-0 items-end gap-1.5 md:hidden flex-col">
            <AlertDaysEditor
              productId={product.id}
              subdomain={subdomain}
              currentDays={product.expiryAlertDaysOverride}
            />
            <ExpiryStatusBadge status={product.worstStatus} />
            <StockGapBadge product={product} />
          </div>
        }
      />

      <BaseCardContent className="hidden items-center justify-center md:flex">
        <span className="text-sm text-muted-foreground tabular-nums">{product.activeBatchCount}</span>
      </BaseCardContent>

      <BaseCardContent className="hidden flex-col items-center justify-center gap-1 md:flex">
        <ExpiryStatusBadge status={product.worstStatus} />
        <StockGapBadge product={product} />
      </BaseCardContent>

      <BaseCardContent className="hidden items-center justify-center xl:flex">
        <AlertDaysEditor
          productId={product.id}
          subdomain={subdomain}
          currentDays={product.expiryAlertDaysOverride}
        />
      </BaseCardContent>

      <BaseCardFooter align="center" className="gap-1.5">
        <RowActions
          menuTitle={t('moreActionsAria')}
          menuDescription={`${product.name} · ${batchesLabel}`}
          actions={[
            {
              key: 'add-batch',
              label: t('addBatchAria'),
              icon: <Plus />,
              onSelect: () => onAddBatch(product),
            },
            {
              key: 'disable-tracking',
              label: t('disableAria'),
              icon: <BellOff />,
              destructive: true,
              // A product with active lots cannot stop tracking: drawn disabled with the reason
              disabled: product.activeBatchCount > 0 || isPending,
              disabledReason: product.activeBatchCount > 0 ? t('disableTooltip') : isPending ? t('disablingTracking') : undefined,
              onSelect: handleDisable,
            },
          ]}
        />

        <ExpandToggleButton
          variant={ROW_ACTION_BUTTON_VARIANT}
          size={ROW_ACTION_BUTTON_SIZE}
          isExpanded={expanded}
          onToggle={() => setExpanded((v) => !v)}
          aria-label={expanded ? t('collapseAria') : t('expandAria')}
          aria-controls={`batches-${product.id}`}
        />
      </BaseCardFooter>

      <BaseCardExpandable id={`batches-${product.id}`}>
        <div className="cursor-default bg-muted/30 px-3 py-3">
          {/* Aviso — en mobile ya está en la fila principal; en tablet (md–lg) la columna dedicada solo existe desde xl */}
          <div className="hidden items-center gap-2 mb-3 md:flex xl:hidden">
            <AlertDaysEditor
              productId={product.id}
              subdomain={subdomain}
              currentDays={product.expiryAlertDaysOverride}
            />
          </div>

          <StockLotGapsPanel gaps={product.stockGaps} subdomain={subdomain} canManageStock={canManageStock} />

          {product.batches.length === 0 ? (
            <Text size="caption" className="py-3 italic">{t('noBatches')}</Text>
          ) : (
            <>
              {/* Mobile: lista compacta de Items en vez de tabla con scroll horizontal */}
              <div className="flex flex-col gap-2 md:hidden">
                {product.batches.map((batch) => (
                  <BatchItemRow
                    key={batch.id}
                    batch={batch}
                    storeId={batch.storeId}
                    subdomain={subdomain}
                    isOwnerOrAdmin={isOwnerOrAdmin}
                  />
                ))}
              </div>

              {/* Tablet/desktop: tabla original */}
              <div className="hidden overflow-x-auto rounded-none border border-border/50 md:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border/50 bg-muted/40">
                      <th className="py-1.5 pl-3 pr-2 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {t('subColumns.code')}
                      </th>
                      <th className="py-1.5 px-2 text-right font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {t('subColumns.qty')}
                      </th>
                      <th className="py-1.5 px-2 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {t('subColumns.expiry')}
                      </th>
                      <th className="py-1.5 px-2 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {t('subColumns.variant')}
                      </th>
                      <th className="py-1.5 px-2 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {t('subColumns.branch')}
                      </th>
                      <th className="py-1.5 px-2 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {t('subColumns.status')}
                      </th>
                      <th className="py-1.5 px-2 text-right font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {t('subColumns.actions')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {product.batches.map((batch) => (
                      <BatchSubRow
                        key={batch.id}
                        batch={batch}
                        storeId={batch.storeId}
                        subdomain={subdomain}
                        isOwnerOrAdmin={isOwnerOrAdmin}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </BaseCardExpandable>
    </IndustrialTableRow>
  );
}
