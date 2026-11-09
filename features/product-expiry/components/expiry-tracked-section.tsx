'use client';

import { AlertTriangle, Bell, BellOff, CheckCircle, MoreHorizontal, Package, Pencil, Plus, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition } from 'react';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { ExpandToggleButton } from '@/features/global/components/button/expand-toggle-button';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { InputField } from '@/features/global/components/form';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { IndustrialTableShell } from '@/features/global/components/industrial-table/industrial-table-shell';
import { Item } from '@/features/global/components/item/item';
import { NumberStepper } from '@/features/global/components/number-stepper/number-stepper';
import { handleDisableExpiryTrackingAction } from '@/features/product-expiry/actions/handle-disable-expiry-tracking.action';
import { handleUpdateExpiryAlertDaysAction } from '@/features/product-expiry/actions/handle-update-expiry-alert-days.action';
import { BatchReportChip } from '@/features/product-expiry/components/batch-report-chip';
import { BatchReportHint } from '@/features/product-expiry/components/batch-report-hint';
import { BatchRowActions } from '@/features/product-expiry/components/batch-row-actions';
import { CreateBatchDialog } from '@/features/product-expiry/components/create-batch-dialog';
import { ExpiryTrackedColumnHeader } from '@/features/product-expiry/components/expiry-tracked-column-header';
import { ProductNotSellableBadge } from '@/features/product-expiry/components/product-not-sellable-badge';
import { RecentReportsDialog } from '@/features/product-expiry/components/recent-reports-dialog';
import { StockLotGapsPanel } from '@/features/product-expiry/components/stock-lot-gaps-panel';
import { DEFAULT_EXPIRY_THRESHOLD_DAYS, EXPIRY_ALERT_DAYS_MAX, EXPIRY_ALERT_DAYS_MIN, EXPIRY_TRACKED_ROW_GRID_CLASSNAME, STATUS_BADGE_VARIANT, STATUS_LEFT_BORDER } from '@/features/product-expiry/constants';
import type { AlertDaysEditorProps, BatchSubRowProps, ExpiryStatusBadgeProps, ExpiryTrackedSectionProps, TrackedProductCardRowProps, TrackedProductRow } from '@/features/product-expiry/types';
import { getVariantDisplayLabel } from '@/features/product-expiry/utils/get-variant-display-label';
import { variantDisplaySku } from '@/features/products/utils/variant-display-sku';
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerLabel,
  DropDrawerSeparator,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { cn } from '@/features/shadcn/utils/cn';
import { Link } from '@/i18n/navigation';

function ExpiryStatusBadge({ status }: ExpiryStatusBadgeProps) {
  const t = useTranslations('store.productExpiry.trackedSection.statusLabels');
  return (
    <Badge variant={STATUS_BADGE_VARIANT[status]} size="sm" className="gap-1">
      {status === 'OK' ? (
        <CheckCircle className="size-3 shrink-0" />
      ) : (
        <AlertTriangle className="size-3 shrink-0" />
      )}
      {t(status)}
    </Badge>
  );
}

// timeZone: 'UTC' prevents the UTC-midnight date from shifting back one day in local timezones
function formatBatchExpiryDate(expiryDate: string | Date) {
  return new Date(expiryDate).toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function BatchSubRow({ batch, storeId, subdomain, isOwnerOrAdmin }: BatchSubRowProps) {
  const dateLabel = formatBatchExpiryDate(batch.expiryDate);

  return (
    <tr className="border-t border-border/40 hover:bg-muted/20 transition-colors">
      <td className="py-2 pl-3 pr-2 text-xs font-mono text-foreground/70">
        {batch.batchCode ?? <span className="text-muted-foreground select-none">—</span>}
      </td>
      <td className="py-2 px-2 text-xs text-foreground/70 text-right tabular-nums">
        {batch.quantity} u.
      </td>
      <td className="py-2 px-2 text-xs text-foreground/70 whitespace-nowrap">
        {dateLabel}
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
            <span className="font-mono text-[10px] text-muted-foreground">{variantDisplaySku(batch.variant)}</span>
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

function BatchItemRow({ batch, storeId, subdomain, isOwnerOrAdmin }: BatchSubRowProps) {
  const dateLabel = formatBatchExpiryDate(batch.expiryDate);

  const title = (
    <>
      {batch.batchCode ?? '—'}
      {batch.variant && (
        <Link
          href={`/stores/${subdomain}/products/${batch.productId}/variants/${batch.variant.id}`}
          className="font-normal text-muted-foreground hover:underline underline-offset-2"
        >
          {' '}
          ({getVariantDisplayLabel(batch.variant)})
        </Link>
      )}
    </>
  );

  // On a phone the actions have their own line under the batch (a button needs the width), with the
  // sentence that says what to do
  return (
    <div>
      <Item
        layout="horizontal"
        size="sm"
        padding="md"
        rounded="none"
        label={title}
        description={`${batch.branchName} · ${batch.quantity} u. · ${dateLabel}`}
        suffix={
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <ExpiryStatusBadge status={batch.expiryStatus} />
            <BatchReportChip batch={batch} />
          </div>
        }
      />
      <div className="flex flex-col gap-2 px-3 pb-3 empty:hidden">
        <BatchReportHint batch={batch} />
        <BatchRowActions
          batch={batch}
          storeId={storeId}
          subdomain={subdomain}
          isOwnerOrAdmin={isOwnerOrAdmin}
        />
      </div>
    </div>
  );
}

function AlertDaysEditor({ productId, subdomain, currentDays }: AlertDaysEditorProps) {
  const t = useTranslations('store.productExpiry.trackedSection');
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(currentDays ?? DEFAULT_EXPIRY_THRESHOLD_DAYS));
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const displayDays = currentDays ?? DEFAULT_EXPIRY_THRESHOLD_DAYS;
  const isOverridden = currentDays !== null;

  function handleOpen() {
    setValue(String(displayDays));
    setEditing(true);
    setTimeout(() => inputRef.current?.select(), 0);
  }

  function handleSave() {
    const parsed = parseInt(value, 10);
    const days = Number.isFinite(parsed) && parsed > 0
      ? Math.min(EXPIRY_ALERT_DAYS_MAX, Math.max(EXPIRY_ALERT_DAYS_MIN, parsed))
      : null;
    startTransition(async () => {
      await handleUpdateExpiryAlertDaysAction(subdomain, productId, days);
    });
    setEditing(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') handleSave();
    if (e.key === 'Escape') setEditing(false);
  }

  if (editing) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <Bell className="size-3 text-muted-foreground shrink-0" />
        <NumberStepper
          value={value}
          onValueChange={setValue}
          min={EXPIRY_ALERT_DAYS_MIN}
          max={EXPIRY_ALERT_DAYS_MAX}
          inputRef={inputRef}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          aria-label={t('alertDaysInputLabel')}
          decrementLabel={t('alertDaysDecrease')}
          incrementLabel={t('alertDaysIncrease')}
        />
        <span className="text-xs text-muted-foreground">{t('alertDaysUnit')}</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleOpen}
      disabled={isPending}
      title="Avisar N días antes del vencimiento (clic para cambiar)"
      className={cn(
        'group inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs transition-colors hover:bg-muted',
        isOverridden ? 'text-primary font-medium' : 'text-muted-foreground',
      )}
    >
      <Bell className="size-3 shrink-0" />
      {displayDays}d
      <Pencil className="size-3 shrink-0 opacity-0 group-hover:opacity-50 transition-opacity" />
    </button>
  );
}

/** "Desfase": stock and lots of this product don't match somewhere (bloque 2). */
function StockGapBadge({ product }: { product: TrackedProductRow }) {
  const t = useTranslations('store.productExpiry.stockGaps');
  if (product.stockGaps.length === 0) return null;
  return (
    <Badge variant="warning" size="sm" tooltip={t('badgeTooltip')}>
      {t('badge')}
    </Badge>
  );
}

function TrackedProductCardRow({
  product,
  subdomain,
  isOwnerOrAdmin,
  canManageStock,
  onAddBatch,
}: TrackedProductCardRowProps) {
  const t = useTranslations('store.productExpiry.trackedSection');
  const [expanded, setExpanded] = useState(true);

  function handleDisable() {
    void handleDisableExpiryTrackingAction(subdomain, product.id);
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

    // El contenido del DropDrawer (kebab de cada lote) se renderiza en un
    // portal — sus items no son <button>/[role="button"] (son
    // [role="menuitem"] del Radix subyacente), así que el check de arriba no
    // los cubre. Sin este chequeo, clickear "Editar reporte"/"Ver reporte"
    // etc. colapsaba la fila por error.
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
            <span className="text-xs text-muted-foreground tabular-nums md:hidden">
              {product.activeBatchCount} {t('columns.batches').toLowerCase()}
            </span>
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
        {/* Mobile/tablet: three-dots → DropDrawer */}
        <div className="lg:hidden">
          <DropDrawer>
            <DropDrawerTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label={t('moreActionsAria')}
                data-row-interactive="true"
              >
                <MoreHorizontal />
              </Button>
            </DropDrawerTrigger>
            <DropDrawerContent>
              <DropDrawerLabel className="flex flex-col">
                <span className="text-sm font-semibold">{product.name}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {product.activeBatchCount} {t('columns.batches').toLowerCase()}
                </span>
              </DropDrawerLabel>
              <DropDrawerSeparator />
              <DropDrawerGroup>
                <DropDrawerItem onSelect={() => onAddBatch(product)}>
                  <Plus className="h-4 w-4 mr-2" />
                  {t('addBatch')}
                </DropDrawerItem>
                <DropDrawerItem
                  onSelect={handleDisable}
                  disabled={product.activeBatchCount > 0}
                >
                  <BellOff className="h-4 w-4 mr-2" />
                  <span className="flex flex-col text-left">
                    <span>{t('disable')}</span>
                    {product.activeBatchCount > 0 && (
                      <span className="text-xs text-muted-foreground">{t('disableTooltip')}</span>
                    )}
                  </span>
                </DropDrawerItem>
              </DropDrawerGroup>
            </DropDrawerContent>
          </DropDrawer>
        </div>

        {/* Desktop lg+: icon buttons */}
        <div className="hidden lg:flex items-center gap-1.5">
          <Button
            type="button"
            data-testid={`add-batch-btn-${product.id}`}
            size="icon-sm"
            variant="outline"
            data-row-interactive="true"
            aria-label={t('addBatchAria')}
            tooltip={t('addBatchAria')}
            onClick={() => onAddBatch(product)}
          >
            <Plus className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            data-row-interactive="true"
            disabled={product.activeBatchCount > 0}
            aria-label={t('disableAria')}
            tooltip={product.activeBatchCount > 0 ? t('disableTooltip') : t('disableAria')}
            onClick={handleDisable}
          >
            <BellOff className="size-4" />
          </Button>
        </div>

        <ExpandToggleButton
          variant="outline"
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
            <p className="py-3 text-xs text-muted-foreground italic">{t('noBatches')}</p>
          ) : (
            <>
              {/* Mobile: lista compacta de Items en vez de tabla con scroll horizontal */}
              <div className="flex flex-col divide-y divide-border rounded-none border border-border/50 md:hidden">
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

export function ExpiryTrackedSection({
  products,
  storeId,
  subdomain,
  isOwnerOrAdmin,
  canManageStock,
  pendingCount = 0,
}: ExpiryTrackedSectionProps) {
  const t = useTranslations('store.productExpiry.trackedSection');
  const [search, setSearch] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<TrackedProductRow | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const filtered = search
    ? products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    : products;

  function handleAddBatch(product: TrackedProductRow) {
    setSelectedProduct(product);
    setDialogOpen(true);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 flex-wrap justify-between">
        <div className="w-full max-w-xs">
          <InputField
            label={t('searchLabel')}
            ariaLabel={t('searchLabel')}
            hideLabel
            placeholder={t('searchPlaceholder')}
            value={search}
            inputMode="search"
            onChange={(e) => setSearch(e.currentTarget.value)}
            className="bg-card! backdrop-blur-xs rounded-[4px]"
            inputClassName="text-xs md:text-xs"
            startIcon={<Search className="h-4 w-4 text-muted-foreground" />}
            endIcon={
              search ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setSearch('')}
                  className="h-8 w-8 p-0 hover:bg-transparent rounded-[4px]"
                  aria-label={t('clearSearch')}
                >
                  <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                </Button>
              ) : undefined
            }
          />
        </div>

        <RecentReportsDialog subdomain={subdomain} isOwnerOrAdmin={isOwnerOrAdmin} pendingCount={pendingCount} />
      </div>

      {filtered.length === 0 ? (
        <div data-testid="expiry-tracked-empty">
          <EmptyState
            size="compact"
            icon={search ? <Search className="h-4 w-4" /> : <Package className="h-4 w-4" />}
            title={search ? t('searchNoResults') : t('empty')}
          />
        </div>
      ) : (
        <>
          <IndustrialTableShell>
            <ExpiryTrackedColumnHeader />
            <div className="flex flex-col divide-y divide-border">
              {filtered.map((product) => (
                <TrackedProductCardRow
                  key={product.id}
                  product={product}
                  subdomain={subdomain}
                  isOwnerOrAdmin={isOwnerOrAdmin}
                  canManageStock={canManageStock}
                  onAddBatch={handleAddBatch}
                />
              ))}
            </div>
          </IndustrialTableShell>

          {selectedProduct && (
            <CreateBatchDialog
              storeId={storeId}
              subdomain={subdomain}
              productId={selectedProduct.id}
              variants={selectedProduct.variants}
              open={dialogOpen}
              onOpenChange={setDialogOpen}
            />
          )}
        </>
      )}
    </div>
  );
}
