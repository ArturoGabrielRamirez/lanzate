'use client';

import { formatDistanceToNow } from 'date-fns';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ACTION_LABELS } from '@/features/activity-log/constants';
import { ENTITY_BADGE_CLASS, ENTITY_ROUTES, FALLBACK_BADGE_CLASS } from '@/features/activity-log/constants/activity-log-ui.constants';
import type { ActivityLogEntryCardProps } from '@/features/activity-log/types';
import { truncateId } from '@/features/activity-log/utils';
import { Avatar } from '@/features/global/components/avatar/avatar';
import {
  BaseCard,
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { Badge } from '@/features/shadcn/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/features/shadcn/components/ui/tooltip';
import { cn } from '@/features/shadcn/utils/cn';
import { Link } from '@/i18n/navigation';

export function ActivityLogCardRow({ entry, subdomain }: ActivityLogEntryCardProps) {
  const t = useTranslations('activityLog');
  const [expanded, setExpanded] = useState(false);
  // Anonymized accounts keep their row (deletion is deferred, never erased) but
  // `username` is overwritten to `deleted_<cuid>` — show a placeholder instead
  // of that raw value (docs/account-delete.md #40).
  const displayName = entry.user.isAnonymized ? t('deletedUser') : entry.user.username;
  const avatarFallback = displayName?.[0] ?? entry.user.email[0] ?? '?';
  const actionLabel = ACTION_LABELS[entry.action] ?? entry.action;
  const badgeClass = ENTITY_BADGE_CLASS[entry.entityType] ?? FALLBACK_BADGE_CLASS;
  const relativeTime = formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true });
  const fullDate = new Date(entry.createdAt).toLocaleString();

  const entityHref = entry.entityId && ENTITY_ROUTES[entry.entityType]
    ? ENTITY_ROUTES[entry.entityType](subdomain, entry.entityId)
    : null;

  return (
    <>
    {false && (
    <BaseCard
      layout="row"
      divided
      size="sm"
      padding="none"
      variant="default"
      hover="primary"
      columnGap="none"
      grainy
      rounded="md"
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
      className={cn(
        '*:data-[slot=base-card-content]:border-l-0',
        'md:grid! md:grid-cols-[2fr_1.5fr_1fr_1fr_1fr_80px]',
        'md:*:data-[slot=base-card-content]:border-l',
      )}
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
              <TooltipContent><p>{fullDate}</p></TooltipContent>
            </Tooltip>
          </TooltipProvider>
        }
      />

      {/* Desktop: Column 2 — Entity type badge */}
      <BaseCardContent className="hidden md:flex items-center justify-center">
        <Badge variant="outline" className={cn('text-xs font-medium', badgeClass)}>
          {entry.entityType}
        </Badge>
      </BaseCardContent>

      {/* Desktop: Column 3 — Entity ID */}
      <BaseCardContent className="hidden md:flex items-center">
        <span
          className="font-mono text-xs text-muted-foreground truncate"
          title={entry.entityId ?? ''}
        >
          {entry.entityId ? truncateId(entry.entityId) : '—'}
        </span>
      </BaseCardContent>

      {/* Desktop: Column 4 — Details */}
      <BaseCardContent className="hidden md:flex items-center">
        <span className="truncate text-xs text-muted-foreground">
          {entry.details ?? '—'}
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
              <p>{fullDate}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </BaseCardContent>

      {/* Actions footer — always visible */}
      <BaseCardFooter align="center" className="gap-1.5">
        {entityHref ? (
          <Button
            size="icon-sm"
            variant="outline"
            data-row-interactive="true"
            aria-label={t('viewDetailTooltip')}
            tooltip={t('viewDetailTooltip')}
            onClick={(e) => e.stopPropagation()}
            asChild
          >
            <Link href={entityHref!}>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        ) : (
          <span className="size-7" />
        )}

        <Button
          variant="outline"
          size="icon-sm"
          data-row-interactive="true"
          aria-label={expanded ? 'Colapsar' : 'Expandir'}
          onClick={(e) => { e.stopPropagation(); setExpanded(v => !v); }}
        >
          <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", expanded && "rotate-180")} />
        </Button>
      </BaseCardFooter>

      {/* Expandable — entity badge + ID + details */}
      <BaseCardExpandable>
        <div className="flex flex-col gap-2 px-4 pb-3 pt-2 border-t border-border/50">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className={cn('text-xs font-medium', badgeClass)}>
              {entry.entityType}
            </Badge>
            {entry.entityId && (
              <span className="font-mono text-xs text-muted-foreground">
                {truncateId(entry.entityId)}
              </span>
            )}
          </div>
          {entry.details && (
            <p className="text-xs text-muted-foreground">{entry.details}</p>
          )}
        </div>
      </BaseCardExpandable>
    </BaseCard>
    )}

    <BaseCard
      layout="row"
      divided
      size="sm"
      padding="none"
      variant="outline"
      hover="muted"
      columnGap="none"
      rounded="none"
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
      className={cn(
        'border-0 shadow-none',
        '*:data-[slot=base-card-content]:border-l-0',
        'md:grid! md:grid-cols-[2fr_1.5fr_1fr_1fr_1fr_80px]',
        'md:*:data-[slot=base-card-content]:border-l',
      )}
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
              <TooltipContent><p>{fullDate}</p></TooltipContent>
            </Tooltip>
          </TooltipProvider>
        }
      />

      {/* Desktop: Column 2 — Entity type badge */}
      <BaseCardContent className="hidden md:flex items-center justify-center">
        <Badge variant="outline" className={cn('text-xs font-medium', badgeClass)}>
          {entry.entityType}
        </Badge>
      </BaseCardContent>

      {/* Desktop: Column 3 — Entity ID */}
      <BaseCardContent className="hidden md:flex items-center">
        <span
          className="font-mono text-xs text-muted-foreground truncate"
          title={entry.entityId ?? ''}
        >
          {entry.entityId ? truncateId(entry.entityId) : '—'}
        </span>
      </BaseCardContent>

      {/* Desktop: Column 4 — Details */}
      <BaseCardContent className="hidden md:flex items-center">
        <span className="truncate text-xs text-muted-foreground">
          {entry.details ?? '—'}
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
              <p>{fullDate}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </BaseCardContent>

      {/* Actions footer — always visible */}
      <BaseCardFooter align="center" className="gap-1.5">
        {entityHref ? (
          <Button
            size="icon-sm"
            variant="outline"
            data-row-interactive="true"
            aria-label={t('viewDetailTooltip')}
            tooltip={t('viewDetailTooltip')}
            onClick={(e) => e.stopPropagation()}
            asChild
          >
            <Link href={entityHref!}>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        ) : (
          <span className="size-7" />
        )}

        <Button
          variant="outline"
          size="icon-sm"
          data-row-interactive="true"
          aria-label={expanded ? 'Colapsar' : 'Expandir'}
          onClick={(e) => { e.stopPropagation(); setExpanded(v => !v); }}
        >
          <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", expanded && "rotate-180")} />
        </Button>
      </BaseCardFooter>

      {/* Expandable — entity badge + ID + details */}
      <BaseCardExpandable>
        <div className="flex flex-col gap-2 px-4 pb-3 pt-2 border-t border-border/50">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className={cn('text-xs font-medium', badgeClass)}>
              {entry.entityType}
            </Badge>
            {entry.entityId && (
              <span className="font-mono text-xs text-muted-foreground">
                {truncateId(entry.entityId)}
              </span>
            )}
          </div>
          {entry.details && (
            <p className="text-xs text-muted-foreground">{entry.details}</p>
          )}
        </div>
      </BaseCardExpandable>
    </BaseCard>
    </>
  );
}
