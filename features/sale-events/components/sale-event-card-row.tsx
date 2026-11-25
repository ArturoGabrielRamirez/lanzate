'use client';

import {
  AlertTriangle,
  Archive,
  ExternalLink,
  Eye,
  ImageDown,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Tag,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type MouseEvent } from 'react';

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
import { ShortcutBadge } from '@/features/global/components/keyboard-shortcuts/shortcut-hint';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/features/global/components/tooltip/tooltip';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { formatShortDate } from '@/features/global/utils/date-formatting';
import { EditSaleEventDialog } from '@/features/sale-events/components/edit-sale-event-dialog';
import { GenerateFlyerDialog } from '@/features/sale-events/components/generate-flyer-dialog';
import { SaleEventDetailSheet } from '@/features/sale-events/components/sale-event-detail-sheet';
import { SaleEventStatusChip } from '@/features/sale-events/components/sale-event-status-chip';
import {
  DISCOUNT_TYPE_BADGE_VARIANTS,
  SALE_EVENT_ROW_GRID_CLASSNAME,
  SCOPE_BADGE_VARIANTS,
} from '@/features/sale-events/constants';
import { useSaleEventRowActions } from '@/features/sale-events/hooks/use-sale-event-row-actions';
import type { SaleEventCardRowProps } from '@/features/sale-events/types';
import { describeSaleEventTargets, getSaleEventTargetsForDisplay } from '@/features/sale-events/utils/describe-sale-event-targets';
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerLabel,
  DropDrawerSeparator,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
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
 * Mobile: name + status, the rest in the expandable section and the actions in a DropDrawer.
 * Campaigns have no detail page: the name and the eye open SaleEventDetailSheet.
 */
export function SaleEventCardRow({
  event,
  storeId,
  subdomain,
  hasExpiredProducts,
  isSelected = false,
}: SaleEventCardRowProps) {
  const t = useTranslations('store.saleEvents');
  const tFlyer = useTranslations('store.saleEvents.flyer');
  const [expanded, setExpanded] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [flyerOpen, setFlyerOpen] = useState(false);
  const actions = useSaleEventRowActions(event, subdomain);

  // Whole products and picked variants ("Remera · Rojo / M") — point 10
  const targets =
    event.scope === 'SPECIFIC_PRODUCTS' ? describeSaleEventTargets(getSaleEventTargetsForDisplay(event)) : [];
  const startLabel = formatShortDate(event.startAt);
  const endLabel = event.endAt ? formatShortDate(event.endAt) : t('table.noEndDate');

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

  const stop = (e: MouseEvent) => e.stopPropagation();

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
                    <p>{t('table.expiredProductsWarning')}</p>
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
          {/* Mobile: DropDrawer with every action */}
          <DropDrawer>
            <DropDrawerTrigger asChild>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={t('table.moreActions')}
                className="md:hidden"
                data-row-interactive="true"
                onClick={stop}
              >
                <MoreHorizontal />
              </Button>
            </DropDrawerTrigger>
            <DropDrawerContent>
              <DropDrawerLabel className="flex flex-col">
                <Typography as="span" variant="small" weight="semibold" className="font-mono text-lg">{event.name}</Typography>
                <Typography as="span" variant="muted" className="font-mono text-xs">{startLabel} → {endLabel}</Typography>
              </DropDrawerLabel>
              <DropDrawerSeparator />
              <DropDrawerGroup>
                <DropDrawerItem onSelect={() => setDetailOpen(true)}>
                  <Eye className="h-4 w-4 mr-2" />
                  {t('table.viewDetail')}
                </DropDrawerItem>
                {actions.canEdit && (
                  <DropDrawerItem onSelect={() => setEditOpen(true)}>
                    <Pencil className="h-4 w-4 mr-2" />
                    {t('actions.edit')}
                  </DropDrawerItem>
                )}
                {actions.canGenerateFlyer && (
                  <DropDrawerItem onSelect={() => setFlyerOpen(true)}>
                    <ImageDown className="h-4 w-4 mr-2" />
                    {tFlyer('generateMenuItem')}
                  </DropDrawerItem>
                )}
                {actions.canPause && (
                  <DropDrawerItem onSelect={actions.pause} disabled={actions.isPending}>
                    <Pause className="h-4 w-4 mr-2" />
                    {t('actions.pause')}
                  </DropDrawerItem>
                )}
                {actions.canResume && (
                  <DropDrawerItem onSelect={actions.resume} disabled={actions.isPending}>
                    <Play className="h-4 w-4 mr-2" />
                    {t('actions.resume')}
                  </DropDrawerItem>
                )}
              </DropDrawerGroup>
              {actions.canArchive && (
                <>
                  <DropDrawerSeparator />
                  <DropDrawerGroup>
                    <DropDrawerItem variant="destructive" onSelect={actions.archive} disabled={actions.isPending}>
                      <Archive className="h-4 w-4 mr-2" />
                      {t('actions.archive')}
                    </DropDrawerItem>
                  </DropDrawerGroup>
                </>
              )}
            </DropDrawerContent>
          </DropDrawer>

          {/* Desktop: one button per action */}
          <div className="hidden items-center gap-1.5 md:flex">
            {actions.canEdit && (
              <div className="relative">
                <Button
                  variant="outline"
                  size="icon-xs"
                  aria-label={t('actions.edit')}
                  tooltip={t('actions.edit')}
                  data-row-interactive="true"
                  data-keyboard-edit="true"
                  onClick={(e) => { e.stopPropagation(); setEditOpen(true); }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                {isSelected && <ShortcutBadge letter="E" />}
              </div>
            )}
            {actions.canGenerateFlyer && (
              <Button
                variant="outline"
                size="icon-xs"
                aria-label={tFlyer('generateMenuItem')}
                tooltip={tFlyer('generateMenuItem')}
                data-row-interactive="true"
                onClick={(e) => { e.stopPropagation(); setFlyerOpen(true); }}
              >
                <ImageDown className="h-3.5 w-3.5" />
              </Button>
            )}
            {actions.canPause && (
              <Button
                variant="outline"
                size="icon-xs"
                aria-label={t('actions.pause')}
                tooltip={t('actions.pause')}
                data-row-interactive="true"
                disabled={actions.isPending}
                onClick={(e) => { e.stopPropagation(); actions.pause(); }}
              >
                <Pause className="h-3.5 w-3.5" />
              </Button>
            )}
            {actions.canResume && (
              <Button
                variant="outline"
                size="icon-xs"
                aria-label={t('actions.resume')}
                tooltip={t('actions.resume')}
                data-row-interactive="true"
                disabled={actions.isPending}
                onClick={(e) => { e.stopPropagation(); actions.resume(); }}
              >
                <Play className="h-3.5 w-3.5" />
              </Button>
            )}
            {actions.canArchive && (
              <Button
                variant="outline"
                size="icon-xs"
                className="text-destructive/60 hover:text-destructive hover:bg-destructive/10 border-destructive/30"
                aria-label={t('actions.archive')}
                tooltip={t('actions.archive')}
                data-row-interactive="true"
                disabled={actions.isPending}
                onClick={(e) => { e.stopPropagation(); actions.archive(); }}
              >
                <Archive className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>

          {/* View detail — always visible. Same look as ViewDetailsButton, but it opens the sheet (no detail page) */}
          <div className="relative">
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t('table.viewDetail')}
              tooltip={t('table.viewDetail')}
              data-row-interactive="true"
              data-keyboard-view="true"
              onClick={(e) => { e.stopPropagation(); setDetailOpen(true); }}
            >
              <Eye className="h-4 w-4" />
            </Button>
            {isSelected && <ShortcutBadge letter="↵" />}
          </div>

          {/* Mobile: expand chevron — always rightmost */}
          <ExpandToggleButton
            variant="outline"
            isExpanded={expanded}
            onToggle={(e) => { e.stopPropagation(); setExpanded((v) => !v); }}
            className="md:hidden"
            data-row-interactive="true"
          />
        </BaseCardFooter>

        {/* Mobile expandable — discount, scope and dates */}
        <BaseCardExpandable>
          <div className="flex flex-col gap-2 border-t border-border/50 px-4 pb-3 pt-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {discountBadges}
              {scopeBadge}
            </div>
            {targetsSummary}
            <span className="text-xs text-muted-foreground" suppressHydrationWarning>
              {startLabel} → {endLabel}
            </span>
          </div>
        </BaseCardExpandable>
      </IndustrialTableRow>

      <SaleEventDetailSheet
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
