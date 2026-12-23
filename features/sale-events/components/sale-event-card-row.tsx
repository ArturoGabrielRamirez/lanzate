'use client';

import { AlertTriangle, ExternalLink, Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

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
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/features/global/components/tooltip/tooltip';
import { Text } from '@/features/global/components/typography/text/text';
import { ROW_ACTION_BUTTON_SIZE, ROW_ACTION_BUTTON_VARIANT } from '@/features/global/constants/row-actions.constants';
import { formatDisplayDate, formatDisplayDateTime } from '@/features/global/utils/format-display-date';
import { formatMoney } from '@/features/global/utils/format-money';
import { EditSaleEventDialog } from '@/features/sale-events/components/edit-sale-event-dialog';
import { GenerateFlyerDialog } from '@/features/sale-events/components/generate-flyer-dialog';
import { SaleEventDetailDialog } from '@/features/sale-events/components/sale-event-detail-dialog';
import { SaleEventRowActions } from '@/features/sale-events/components/sale-event-row-actions';
import { SaleEventStatusChip } from '@/features/sale-events/components/sale-event-status-chip';
import {
  DISCOUNT_TYPE_BADGE_VARIANTS,
  SALE_EVENT_ROW_GRID_CLASSNAME,
  SCOPE_BADGE_VARIANTS,
} from '@/features/sale-events/constants';
import { useSaleEventRowActions } from '@/features/sale-events/hooks/use-sale-event-row-actions';
import type { SaleEventCardRowProps } from '@/features/sale-events/types';
import { describeSaleEventTargets, getSaleEventTargetsForDisplay } from '@/features/sale-events/utils/describe-sale-event-targets';
import { Link } from '@/i18n/navigation';

/** How many targeted products the scope cell lists before "y N más". */
const VISIBLE_TARGETS = 2;

/**
 * SaleEventCardRow Component
 *
 * One campaign of the admin list, on the same industrial row as products,
 * orders and branches.
 *
 * Desktop grid: Campaign | Discount | Scope | Status | Dates | Actions
 * Mobile: name + status, the rest in the expandable section and the actions in the RowActions sheet.
 * Campaigns have no detail page: the name and the eye open SaleEventDetailDialog.
 */
export function SaleEventCardRow({
  event,
  storeId,
  subdomain,
  hasExpiredProducts,
  isSelected = false,
}: SaleEventCardRowProps) {
  const t = useTranslations('store.saleEvents');
  const [expanded, setExpanded] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [flyerOpen, setFlyerOpen] = useState(false);
  const actions = useSaleEventRowActions(event, subdomain);
  const expandableId = `sale-event-${event.id}`;

  // Whole products and picked variants ("Remera · Rojo / M") — point 10
  const targets =
    event.scope === 'SPECIFIC_PRODUCTS' ? describeSaleEventTargets(getSaleEventTargetsForDisplay(event)) : [];
  const startLabel = formatDisplayDate(event.startAt);
  const endLabel = event.endAt ? formatDisplayDate(event.endAt) : t('table.noEndDate');
  const eventValue =
    typeof event.value === 'object' && 'toNumber' in event.value
      ? (event.value as { toNumber: () => number }).toNumber()
      : Number(event.value);
  const exactValue =
    event.discountType === 'PERCENTAGE'
      ? `${eventValue}%`
      : formatMoney(eventValue);
  const createdLabel = formatDisplayDateTime(event.createdAt);

  const discountBadges = (
    <span className="flex flex-wrap items-center gap-1">
      <Badge size="sm" variant={DISCOUNT_TYPE_BADGE_VARIANTS[event.discountType]}>
        {t(`discountTypes.${event.discountType}` as Parameters<typeof t>[0])}
      </Badge>
      {event.combinable && (
        <Badge size="sm" variant="teal">
          {t('table.combinable')}
        </Badge>
      )}
    </span>
  );

  const scopeBadge = (
    <Badge size="sm" variant={SCOPE_BADGE_VARIANTS[event.scope]}>
      {t(`scopes.${event.scope}` as Parameters<typeof t>[0])}
    </Badge>
  );

  const targetsSummary = targets.length > 0 && (
    <span className="max-w-full truncate text-xs text-muted-foreground" title={targets.join(', ')}>
      {targets.slice(0, VISIBLE_TARGETS).join(' — ')}
      {targets.length > VISIBLE_TARGETS && ` ${t('table.targetsMore', { count: targets.length - VISIBLE_TARGETS })}`}
    </span>
  );

  return (
    <>
      <IndustrialTableRow
        gridClassName={SALE_EVENT_ROW_GRID_CLASSNAME}
        expandable
        expanded={expanded}
        onExpandedChange={setExpanded}
      >
        {/* Col 1: icon + name (opens the detail) + expired warning */}
        <BaseCardHeader
          icon={
            <Avatar
              shape="square"
              alt={event.name}
              fallback={<Tag className="h-5 w-5 text-muted-foreground" />}
            />
          }
          title={
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <Button
                variant="link"
                size="xs"
                data-row-interactive="true"
                onClick={(e) => { e.stopPropagation(); setDetailOpen(true); }}
                className="h-auto min-w-0 justify-start truncate p-0 text-left text-sm font-medium text-foreground!"
              >
                {event.name}
              </Button>
              {hasExpiredProducts && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <AlertTriangle
                      className="h-4 w-4 shrink-0 cursor-help text-amber-500"
                      aria-label={t('table.expiredProductsWarning')}
                    />
                  </TooltipTrigger>
                  <TooltipContent className="space-y-1.5">
                    <Text size="inherit" tone="inherit">{t('table.expiredProductsWarning')}</Text>
                    <Link
                      href={`/stores/${subdomain}/products/expiry`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-primary-foreground underline hover:opacity-70"
                    >
                      {t('table.expiredProductsLink')}
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </TooltipContent>
                </Tooltip>
              )}
            </span>
          }
          description={
            <span className="md:hidden">
              <SaleEventStatusChip displayStatus={actions.displayStatus} />
            </span>
          }
        />

        {/* Desktop: Col 2 — Discount type (+ combinable) */}
        <BaseCardContent className="hidden items-center justify-center md:flex">
          {discountBadges}
        </BaseCardContent>

        {/* Desktop: Col 3 — Scope + targeted products */}
        <BaseCardContent className="hidden min-w-0 flex-col items-center justify-center gap-1 md:flex">
          {scopeBadge}
          {targetsSummary}
        </BaseCardContent>

        {/* Desktop: Col 4 — Status */}
        <BaseCardContent className="hidden items-center justify-center md:flex">
          <SaleEventStatusChip displayStatus={actions.displayStatus} />
        </BaseCardContent>

        {/* Desktop: Col 5 — Dates */}
        <BaseCardContent className="hidden flex-col justify-center gap-0.5 md:flex">
          <span className="text-xs text-muted-foreground" suppressHydrationWarning>{startLabel}</span>
          <span className="text-xs text-muted-foreground" suppressHydrationWarning>→ {endLabel}</span>
        </BaseCardContent>

        {/* Col 6: Actions */}
        <BaseCardFooter align="center" className="gap-1.5">
          <SaleEventRowActions
            event={event}
            actions={actions}
            dates={`${startLabel} → ${endLabel}`}
            isSelected={isSelected}
            onView={() => setDetailOpen(true)}
            onEdit={() => setEditOpen(true)}
            onGenerateFlyer={() => setFlyerOpen(true)}
          />

          {/* Expand chevron: on mobile it reveals hidden columns; on desktop it reveals extra data */}
          <ExpandToggleButton
            variant={ROW_ACTION_BUTTON_VARIANT}
            size={ROW_ACTION_BUTTON_SIZE}
            isExpanded={expanded}
            onToggle={(e) => { e.stopPropagation(); setExpanded((v) => !v); }}
            aria-controls={expandableId}
            aria-label={expanded ? t('details.collapseAria') : t('details.expandAria')}
            data-row-interactive="true"
          />
        </BaseCardFooter>

        {/* Desktop: extra campaign configuration. Mobile: also repeats the hidden row columns. */}
        <BaseCardExpandable id={expandableId}>
          <div className="grid gap-4 border-t border-border/50 px-4 pb-3 pt-3 md:grid-cols-3">
            <div className="flex flex-col gap-2 md:hidden">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                {t('details.mobileSummary')}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {discountBadges}
                {scopeBadge}
                <SaleEventStatusChip displayStatus={actions.displayStatus} />
              </div>
              <span className="text-xs text-muted-foreground" suppressHydrationWarning>
                {startLabel} → {endLabel}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                {t('details.configuration')}
              </span>
              <div className="text-sm font-semibold">{t(`discountTypes.${event.discountType}` as Parameters<typeof t>[0])} · {exactValue}</div>
              <div className="text-xs text-muted-foreground">
                {event.combinable ? t('detail.combinableYes') : t('detail.combinableNo')}
              </div>
              <div className="text-[10px] text-muted-foreground">{t('details.createdAt', { date: createdLabel })}</div>
            </div>

            <div className="flex min-w-0 flex-col gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                {t('details.coverage')}
              </span>
              {targets.length > 0 ? (
                <ul className="flex flex-col gap-1">
                  {targets.map((target) => (
                    <li key={target} className="truncate text-xs text-muted-foreground" title={target}>{target}</li>
                  ))}
                </ul>
              ) : (
                <span className="text-xs text-muted-foreground">{t('details.storeWide')}</span>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                {t('details.statusAndDates')}
              </span>
              <SaleEventStatusChip displayStatus={actions.displayStatus} />
              <span className="text-xs text-muted-foreground" suppressHydrationWarning>
                {startLabel} → {endLabel}
              </span>
            </div>
          </div>
        </BaseCardExpandable>
      </IndustrialTableRow>

      <SaleEventDetailDialog
        event={event}
        subdomain={subdomain}
        open={detailOpen}
        onOpenChange={setDetailOpen}
      />
      <EditSaleEventDialog
        event={event}
        storeId={storeId}
        subdomain={subdomain}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
      <GenerateFlyerDialog
        event={event}
        subdomain={subdomain}
        open={flyerOpen}
        onOpenChange={setFlyerOpen}
      />
    </>
  );
}
