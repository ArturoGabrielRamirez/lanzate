'use client';

import { AlertTriangle, Bell, CheckCircle, ChevronDown, Minus, Pencil, Plus, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Fragment, useRef, useState, useTransition } from 'react';

import { Button } from '@/features/global/components/button/button';
import { InputField } from '@/features/global/components/form';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { handleDisableExpiryTrackingAction } from '@/features/product-expiry/actions/handle-disable-expiry-tracking.action';
import { handleUpdateExpiryAlertDaysAction } from '@/features/product-expiry/actions/handle-update-expiry-alert-days.action';
import { BatchRowActions } from '@/features/product-expiry/components/batch-row-actions';
import { CreateBatchDialog } from '@/features/product-expiry/components/create-batch-dialog';
import { DEFAULT_EXPIRY_THRESHOLD_DAYS, STATUS_CLASSES, STATUS_LEFT_BORDER } from '@/features/product-expiry/constants';
import type { AlertDaysEditorProps, BatchSubRowProps, ExpiryStatus, ExpiryTrackedSectionProps, TrackedProductRow } from '@/features/product-expiry/types';
import { cn } from '@/features/shadcn/utils/cn';

function ExpiryStatusBadge({ status }: { status: ExpiryStatus }) {
  const t = useTranslations('store.productExpiry.trackedSection.statusLabels');
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium',
        STATUS_CLASSES[status],
      )}
    >
      {status === 'OK' ? (
        <CheckCircle className="size-3 shrink-0" />
      ) : (
        <AlertTriangle className="size-3 shrink-0" />
      )}
      {t(status)}
    </span>
  );
}

function BatchSubRow({ batch, storeId, subdomain, isOwnerOrAdmin }: BatchSubRowProps) {
  // timeZone: 'UTC' prevents the UTC-midnight date from shifting back one day in local timezones
  const dateLabel = new Date(batch.expiryDate).toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

  return (
    <tr className="border-t border-border/30 bg-muted/30">
      <td className="py-2.5 pl-12 pr-2 text-xs font-mono text-foreground/70">
        {batch.batchCode ?? <span className="text-muted-foreground select-none">—</span>}
      </td>
      <td className="py-2.5 px-2 text-xs text-foreground/70 text-right tabular-nums">
        {batch.quantity} u.
      </td>
      <td className="py-2.5 px-2 text-xs text-foreground/70 whitespace-nowrap">
        {dateLabel}
      </td>
      <td className="py-2.5 px-2 text-xs text-foreground/70">
        {batch.variant?.sku ?? <span className="text-muted-foreground select-none">—</span>}
      </td>
      <td className="py-2.5 px-2 text-xs text-foreground/70">
        {batch.branchName}
      </td>
      <td className="py-2.5 px-2">
        <ExpiryStatusBadge status={batch.expiryStatus} />
      </td>
      <td className="py-2.5 px-2 text-right">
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
    const days = Number.isFinite(parsed) && parsed > 0 ? parsed : null;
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
    const numVal = parseInt(value, 10);
    const canDecrement = !Number.isFinite(numVal) || numVal > 1;
    const canIncrement = !Number.isFinite(numVal) || numVal < 365;

    // rAF re-focus: when the − button is disabled, onMouseDown/preventDefault alone
    // may not prevent blur in all browsers. Explicitly return focus after any button interaction.
    const keepFocus = () => requestAnimationFrame(() => inputRef.current?.focus());

    function decrement() {
      const n = parseInt(value, 10);
      if (Number.isFinite(n) && n > 1) setValue(String(n - 1));
      keepFocus();
    }
    function increment() {
      const n = parseInt(value, 10);
      if (Number.isFinite(n) && n < 365) setValue(String(n + 1));
      else if (!Number.isFinite(n)) setValue('1');
      keepFocus();
    }

    return (
      <div className="inline-flex items-center gap-1.5">
        <Bell className="size-3 text-muted-foreground shrink-0" />
        {/* Mini-stepper — same visual style as NumberField, h-7 instead of h-9 */}
        <div className="inline-flex h-7 items-center overflow-hidden rounded-lg border border-input text-xs shadow-sm">
          <button
            type="button"
            onClick={decrement}
            onMouseDown={(e) => { e.preventDefault(); keepFocus(); }}
            disabled={!canDecrement}
            aria-label="Reducir días"
            className="flex aspect-square h-full items-center justify-center border-r border-input bg-primary text-primary-foreground hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Minus size={12} strokeWidth={2} aria-hidden="true" />
          </button>
          <input
            ref={inputRef}
            type="number"
            min={1}
            max={365}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onBlur={handleSave}
            onKeyDown={handleKeyDown}
            className="w-10 bg-input px-1 text-center tabular-nums text-foreground focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            aria-label="Días de aviso antes del vencimiento"
          />
          <button
            type="button"
            onClick={increment}
            onMouseDown={(e) => { e.preventDefault(); keepFocus(); }}
            disabled={!canIncrement}
            aria-label="Aumentar días"
            className="flex aspect-square h-full items-center justify-center border-l border-input bg-primary text-primary-foreground hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={12} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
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

export function ExpiryTrackedSection({
  products,
  storeId,
  subdomain,
  isOwnerOrAdmin,
}: ExpiryTrackedSectionProps) {
  const t = useTranslations('store.productExpiry.trackedSection');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<TrackedProductRow | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const filtered = search
    ? products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    : products;

  function handleAddBatch(product: TrackedProductRow) {
    setSelectedProduct(product);
    setDialogOpen(true);
  }

  function handleToggleExpand(productId: string) {
    setExpandedId((prev) => (prev === productId ? null : productId));
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 flex-wrap">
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
      </div>

      {filtered.length === 0 ? (
        <p
          data-testid="expiry-tracked-empty"
          className="text-sm text-muted-foreground py-4"
        >
          {search ? t('searchNoResults') : t('empty')}
        </p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <Typography as="th" variant="eyebrow" weight="medium" className="py-2.5 px-3 text-left text-xs">
                    {t('columns.product')}
                  </Typography>
                  <Typography as="th" variant="eyebrow" weight="medium" className="py-2.5 px-2 text-right text-xs">
                    {t('columns.batches')}
                  </Typography>
                  <Typography as="th" variant="eyebrow" weight="medium" className="py-2.5 px-2 text-left text-xs">
                    {t('columns.status')}
                  </Typography>
                  <Typography as="th" variant="eyebrow" weight="medium" className="py-2.5 px-2 text-left text-xs">
                    {t('columns.notice')}
                  </Typography>
                  <th className="py-2.5 px-2" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((product) => {
                  const isExpanded = expandedId === product.id;
                  return (
                    <Fragment key={product.id}>
                      <tr
                        className="border-t border-border/50 hover:bg-muted/20 cursor-pointer transition-colors"
                        onClick={() => handleToggleExpand(product.id)}
                      >
                        <td className={cn('py-3 px-3 font-medium', STATUS_LEFT_BORDER[product.worstStatus])}>
                          <span className="flex items-center gap-2">
                            <ChevronDown
                              className={cn(
                                'size-4 shrink-0 text-muted-foreground transition-transform duration-200',
                                isExpanded && 'rotate-180',
                              )}
                            />
                            {product.name}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-right text-muted-foreground text-sm tabular-nums">
                          {product.activeBatchCount}
                        </td>
                        <td className="py-3 px-2">
                          <ExpiryStatusBadge status={product.worstStatus} />
                        </td>
                        <td
                          className="py-3 px-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <AlertDaysEditor
                            productId={product.id}
                            subdomain={subdomain}
                            currentDays={product.expiryAlertDaysOverride}
                          />
                        </td>
                        <td className="py-3 px-2 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              data-testid={`add-batch-btn-${product.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAddBatch(product);
                              }}
                              className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                            >
                              <Plus className="size-3" />
                              {t('addBatch')}
                            </button>
                            <button
                              type="button"
                              disabled={product.activeBatchCount > 0}
                              title={product.activeBatchCount > 0 ? t('disableTooltip') : undefined}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDisableExpiryTrackingAction(subdomain, product.id);
                              }}
                              className="inline-flex items-center rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              {t('disable')}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Sub-header row — only shown when expanded and there are batches */}
                      {isExpanded && product.batches.length > 0 && (
                        <tr className="bg-muted/10 border-t border-border/30">
                          <Typography as="th" variant="eyebrow-sm" weight="semibold" className="py-1.5 pl-12 pr-2 text-left tracking-widest text-muted-foreground/70">
                            {t('subColumns.code')}
                          </Typography>
                          <Typography as="th" variant="eyebrow-sm" weight="semibold" className="py-1.5 px-2 text-right tracking-widest text-muted-foreground/70">
                            {t('subColumns.qty')}
                          </Typography>
                          <Typography as="th" variant="eyebrow-sm" weight="semibold" className="py-1.5 px-2 text-left tracking-widest text-muted-foreground/70">
                            {t('subColumns.expiry')}
                          </Typography>
                          <Typography as="th" variant="eyebrow-sm" weight="semibold" className="py-1.5 px-2 text-left tracking-widest text-muted-foreground/70">
                            {t('subColumns.variant')}
                          </Typography>
                          <Typography as="th" variant="eyebrow-sm" weight="semibold" className="py-1.5 px-2 text-left tracking-widest text-muted-foreground/70">
                            {t('subColumns.branch')}
                          </Typography>
                          <Typography as="th" variant="eyebrow-sm" weight="semibold" className="py-1.5 px-2 text-left tracking-widest text-muted-foreground/70">
                            {t('subColumns.status')}
                          </Typography>
                          <th />
                        </tr>
                      )}

                      {isExpanded && product.batches.length === 0 && (
                        <tr className="border-t border-border/40 bg-muted/20">
                          <td colSpan={7} className="py-3 pl-12 text-xs text-muted-foreground italic">
                            {t('noBatches')}
                          </td>
                        </tr>
                      )}

                      {isExpanded &&
                        product.batches.map((batch) => (
                          <BatchSubRow
                            key={batch.id}
                            batch={batch}
                            storeId={storeId}
                            subdomain={subdomain}
                            isOwnerOrAdmin={isOwnerOrAdmin}
                          />
                        ))}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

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
