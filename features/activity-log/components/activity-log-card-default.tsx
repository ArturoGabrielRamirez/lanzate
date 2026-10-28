'use client';

import { ArrowUpRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { ENTITY_BADGE_VARIANT, ENTITY_ROUTES, FALLBACK_BADGE_VARIANT } from '@/features/activity-log/constants/activity-log-ui.constants';
import { type ActivityLogEntryCardDefaultProps } from '@/features/activity-log/types/activity-log.types';
import { truncateId } from '@/features/activity-log/utils';
import { getActivityDetail } from '@/features/activity-log/utils/activity-detail';
import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { ExpandToggleButton } from '@/features/global/components/button/expand-toggle-button';
import { formatTimeAgo } from '@/features/global/utils/date-formatting';
import { Link } from '@/i18n/navigation';

export function ActivityLogCardDefault({ entry, subdomain }: ActivityLogEntryCardDefaultProps) {
  const t = useTranslations('activityLog');
  const locale = useLocale();
  const tEntity = useTranslations('activityLog.entityTypes');
  const entityLabel = tEntity.has(entry.entityType as never) ? tEntity(entry.entityType as never) : entry.entityType;
  // Anonymized accounts keep their row (deletion is deferred, never erased) but
  // `username` is overwritten to `deleted_<cuid>` — show a placeholder instead
  // of that raw value (docs/account-delete.md #40).
  const displayName = entry.user.isAnonymized ? t('deletedUser') : entry.user.username;
  const avatarFallback = displayName?.[0] ?? entry.user.email[0] ?? '?';
  const actionLabel = t.has(`actions.${entry.action}` as never) ? t(`actions.${entry.action}` as never) : entry.action;
  const detail = getActivityDetail(entry.details, entry.metadata);
  const detailText = detail ? t(`details.${detail.key}` as never, detail.params as never) : entry.details;
  const badgeVariant = ENTITY_BADGE_VARIANT[entry.entityType] ?? FALLBACK_BADGE_VARIANT;
  const relativeTime = formatTimeAgo(entry.createdAt, locale);
  const [expanded, setExpanded] = useState(false);

  const entityHref = entry.entityId && ENTITY_ROUTES[entry.entityType]
    ? ENTITY_ROUTES[entry.entityType](subdomain, entry.entityId)
    : null;

  return (
    <BaseCard
      layout="column"
      size="md"
      rounded="md"
      padding="none"
      grainy
      hover="muted"
      divided
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
      className="overflow-hidden h-full"
    >
      <BaseCardHeader
        icon={<Avatar shape="square" fallback={avatarFallback} alt={displayName} />}
        title={<span className="text-sm font-semibold">{displayName}</span>}
        description={<span className="text-xs text-muted-foreground">{actionLabel}</span>}
      />
      <BaseCardContent className="flex items-center justify-between gap-2">
        <Badge variant={badgeVariant} size="sm">
          {entityLabel}
        </Badge>
        <time dateTime={new Date(entry.createdAt).toISOString()} className="text-xs text-muted-foreground">
          {relativeTime}
        </time>
      </BaseCardContent>
      <BaseCardExpandable>
        <div className="flex flex-col gap-2 px-4 py-3 border-t border-border/50">
          {entry.entityName && (
            <span className="text-xs font-medium text-foreground">{entry.entityName}</span>
          )}
          {entry.entityId && (
            <span className="font-mono text-xs text-muted-foreground">
              {truncateId(entry.entityId)}
            </span>
          )}
          <p className="text-xs text-muted-foreground">{detailText ?? '—'}</p>
        </div>
      </BaseCardExpandable>
      <BaseCardFooter align="end">
        {entityHref && (
          <Button variant="outline" size="icon-sm" aria-label={t('viewDetailTooltip')} tooltip={t('viewDetailTooltip')} asChild>
            <Link href={entityHref}>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        )}
        <ExpandToggleButton
          variant="outline"
          isExpanded={expanded}
          onToggle={() => setExpanded((v) => !v)}
        />
      </BaseCardFooter>
    </BaseCard>
  );
}
