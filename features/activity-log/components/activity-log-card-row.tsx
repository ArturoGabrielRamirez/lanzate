'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { ACTIVITY_LOG_ROW_GRID_CLASSNAME } from '@/features/activity-log/constants';
import { ENTITY_BADGE_VARIANT, ENTITY_ROUTES, FALLBACK_BADGE_VARIANT } from '@/features/activity-log/constants/activity-log-ui.constants';
import { useActivityDetailText } from '@/features/activity-log/hooks/use-activity-detail-text';
import type { ActivityLogEntryCardProps } from '@/features/activity-log/types';
import { truncateId } from '@/features/activity-log/utils';
import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { ExpandToggleButton } from '@/features/global/components/button/expand-toggle-button';
import { ViewDetailsButton } from '@/features/global/components/button/view-details-button';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/features/global/components/tooltip/tooltip';
import { Text } from '@/features/global/components/typography/text/text';
import { ROW_ACTION_BUTTON_SIZE, ROW_ACTION_BUTTON_VARIANT } from '@/features/global/constants/row-actions.constants';
import { formatTimeAgo } from '@/features/global/utils/date-formatting';
import { formatDisplayDateTime } from '@/features/global/utils/format-display-date';

export function ActivityLogCardRow({ entry, subdomain }: ActivityLogEntryCardProps) {
  const t = useTranslations('activityLog');
  const locale = useLocale();
  const tEntity = useTranslations('activityLog.entityTypes');
  const [expanded, setExpanded] = useState(false);
  // Anonymized accounts keep their row (deletion is deferred, never erased) but
  // `username` is overwritten to `deleted_<cuid>` — show a placeholder instead
  // of that raw value (docs/account-delete.md #40).
  const displayName = entry.user.isAnonymized ? t('deletedUser') : entry.user.username;
  const avatarFallback = displayName?.[0] ?? entry.user.email[0] ?? '?';
  const entityLabel = tEntity.has(entry.entityType as never) ? tEntity(entry.entityType as never) : entry.entityType;
  const actionLabel = t.has(`actions.${entry.action}` as never) ? t(`actions.${entry.action}` as never) : entry.action;
  const detailText = useActivityDetailText(entry);
  const badgeVariant = ENTITY_BADGE_VARIANT[entry.entityType] ?? FALLBACK_BADGE_VARIANT;
  const relativeTime = formatTimeAgo(entry.createdAt, locale);
  const fullDate = formatDisplayDateTime(entry.createdAt);
  const expandableId = `activity-log-${entry.id}`;

  const entityHref = entry.entityId && ENTITY_ROUTES[entry.entityType]
    ? ENTITY_ROUTES[entry.entityType](subdomain, entry.entityId)
    : null;

  return (
    <IndustrialTableRow
      gridClassName={ACTIVITY_LOG_ROW_GRID_CLASSNAME}
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
    >
      {/* Col 1: Avatar + username + action label + timestamp */}
      <BaseCardHeader
        icon={<Avatar shape="square" fallback={avatarFallback} alt={displayName} />}
        title={<span className="text-sm font-medium leading-tight">{displayName}</span>}
        description={
          <span className="text-xs text-muted-foreground line-clamp-1">{actionLabel}</span>
        }
        action={
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <time
                  dateTime={new Date(entry.createdAt).toISOString()}
                  className="shrink-0 text-xs text-muted-foreground whitespace-nowrap"
                >
                  {relativeTime}
                </time>
              </TooltipTrigger>
              <TooltipContent><Text size="inherit" tone="inherit">{fullDate}</Text></TooltipContent>
            </Tooltip>
          </TooltipProvider>
        }
      />

      {/* Desktop: Column 2 — Entity type badge */}
      <BaseCardContent className="hidden md:flex items-center justify-center">
        <Badge variant={badgeVariant} size="sm">
          {entityLabel}
        </Badge>
      </BaseCardContent>

      {/* Desktop: Column 3 — Entity ID */}
      <BaseCardContent className="hidden md:flex items-center">
        <Text
          as="span"
          size="caption"
          truncate
          mono={!entry.entityName}
          title={entry.entityName ?? entry.entityId ?? ''}
        >
          {entry.entityName ?? (entry.entityId ? truncateId(entry.entityId) : '—')}
        </Text>
      </BaseCardContent>

      {/* Desktop: Column 4 — Details */}
      <BaseCardContent className="hidden md:flex items-center justify-center">
        <span className="truncate text-xs text-muted-foreground">
          {detailText ?? '—'}
        </span>
      </BaseCardContent>

      {/* Desktop: Column 5 — Timestamp */}
      <BaseCardContent className="hidden md:flex items-center justify-center">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <time
                dateTime={new Date(entry.createdAt).toISOString()}
                className="text-xs text-muted-foreground"
              >
                {relativeTime}
              </time>
            </TooltipTrigger>
            <TooltipContent>
              <Text size="inherit" tone="inherit">{fullDate}</Text>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </BaseCardContent>

      {/* Actions footer — always visible */}
      <BaseCardFooter align="center" className="gap-1.5">
        {entityHref ? (
          <ViewDetailsButton
            variant={ROW_ACTION_BUTTON_VARIANT}
            size={ROW_ACTION_BUTTON_SIZE}
            href={entityHref}
            label={t('viewDetailTooltip')}
            data-row-interactive="true"
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <span className="size-6" />
        )}

        <ExpandToggleButton
          variant={ROW_ACTION_BUTTON_VARIANT}
          size={ROW_ACTION_BUTTON_SIZE}
          isExpanded={expanded}
          onToggle={(e) => { e.stopPropagation(); setExpanded(v => !v); }}
          aria-controls={expandableId}
          data-row-interactive="true"
        />
      </BaseCardFooter>

      {/* Expandable — entity badge + ID + details */}
      <BaseCardExpandable id={expandableId}>
        <div className="flex flex-col gap-2 px-4 pb-3 pt-2 border-t border-border/50">
          <div className="flex items-center gap-2">
            <Badge variant={badgeVariant} size="sm">
              {entityLabel}
            </Badge>
            {entry.entityName && (
              <span className="text-xs font-medium text-foreground">{entry.entityName}</span>
            )}
            {entry.entityId && (
              <Text as="span" size="caption" mono>
                {truncateId(entry.entityId)}
              </Text>
            )}
          </div>
          {detailText && (
            <Text size="caption">{detailText}</Text>
          )}
        </div>
      </BaseCardExpandable>
    </IndustrialTableRow>
  );
}
