'use client';

import { formatDistanceToNow } from 'date-fns';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { useState } from 'react';

import { ACTION_LABELS } from '@/features/activity-log/constants';
import { ENTITY_BADGE_CLASS, FALLBACK_BADGE_CLASS } from '@/features/activity-log/constants/activity-log-ui.constants';
import type { ActivityLogEntryCardProps } from '@/features/activity-log/types';
import { ActivityLogEntryCardDefaultProps } from '@/features/activity-log/types/activity-log.types';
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


const ENTITY_ROUTES: Record<string, (subdomain: string, entityId: string) => string> = {
  ORDER: (subdomain, entityId) => `/stores/${subdomain}/orders/${entityId}`,
  PRODUCT: (subdomain, entityId) => `/stores/${subdomain}/products/${entityId}`,
  BRANCH: (subdomain, entityId) => `/stores/${subdomain}/operations/branches/${entityId}`,
};

/**
 * ActivityLogCardRow Component
 *
 * Displays a single activity log entry as a grid row, aligned with the
 * BaseSurface column headers in ActivityLogContainer.
 *
 * Desktop grid: Avatar | User/Action | Type badge | EntityId | Details | Date | Actions
 * Mobile: collapsed card layout showing key info.
 */
export function ActivityLogCardRow({ entry, subdomain }: ActivityLogEntryCardProps) {
  const displayName = entry.user.username;
  const avatarFallback = displayName?.[0] ?? entry.user.email[0] ?? '?';
  const actionLabel = ACTION_LABELS[entry.action] ?? entry.action;
  const badgeClass = ENTITY_BADGE_CLASS[entry.entityType] ?? FALLBACK_BADGE_CLASS;
  const relativeTime = formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true });
  const fullDate = new Date(entry.createdAt).toLocaleString();

  const entityHref = entry.entityId && ENTITY_ROUTES[entry.entityType]
    ? ENTITY_ROUTES[entry.entityType](subdomain, entry.entityId)
    : null;

  return (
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
      className={cn(
        '*:data-[slot=base-card-content]:border-l-0',
        'md:grid! md:grid-cols-[2fr_1.5fr_1fr_1fr_1fr_60px]',
        'md:*:data-[slot=base-card-content]:border-l',
      )}
    >
      {/* Mobile layout */}
      <BaseCardContent className="flex w-full flex-none basis-full items-center gap-3 md:hidden">
        <Avatar shape="square" fallback={avatarFallback} alt={displayName} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="block text-sm font-medium leading-tight">{displayName}</span>
              <span className="block truncate text-xs text-muted-foreground">{actionLabel}</span>
            </div>
            <Badge variant="outline" className={cn('shrink-0 text-xs font-medium', badgeClass)}>
              {entry.entityType}
            </Badge>
          </div>
          {entry.details && (
            <span className="mt-1 block truncate text-xs text-muted-foreground">{entry.details}</span>
          )}
        </div>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <time
                dateTime={new Date(entry.createdAt).toISOString()}
                className="shrink-0 text-xs text-muted-foreground"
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

      {/* Desktop: Column 1 — Avatar + User + Action */}
      <BaseCardHeader
        className="hidden md:flex"
        icon={<Avatar shape="square" fallback={avatarFallback} alt={displayName} />}
        title={<span className="text-sm font-medium leading-tight">{displayName}</span>}
        description={<span className="text-xs text-muted-foreground">{actionLabel}</span>}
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

      {/* Desktop: Column 6 — Actions */}
      <BaseCardFooter align="center" className="hidden md:flex w-auto flex-none gap-2">
        {entityHref ? (
          <Button
            size="icon-xs"
            variant="outline"
            data-row-interactive="true"
            aria-label="Ver detalle"
            tooltip="Ver detalle"
            onClick={(e) => e.stopPropagation()}
            asChild
          >
            <Link href={entityHref}>
              <ArrowUpRight />
            </Link>
          </Button>
        ) : (
          <span className="w-7" />
        )}
      </BaseCardFooter>
    </BaseCard>
  );
}

export function ActivityLogCardDefault({ entry, subdomain }: ActivityLogEntryCardDefaultProps) {
  const displayName = entry.user.username;
  const avatarFallback = displayName?.[0] ?? entry.user.email[0] ?? '?';
  const actionLabel = ACTION_LABELS[entry.action] ?? entry.action;
  const badgeClass = ENTITY_BADGE_CLASS[entry.entityType] ?? FALLBACK_BADGE_CLASS;
  const relativeTime = formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true });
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
        <Badge variant="outline" className={cn('text-xs font-medium', badgeClass)}>
          {entry.entityType}
        </Badge>
        <time dateTime={new Date(entry.createdAt).toISOString()} className="text-xs text-muted-foreground">
          {relativeTime}
        </time>
      </BaseCardContent>
      <BaseCardExpandable>
        <div className="flex flex-col gap-2 px-4 py-3 border-t border-border/50">
          {entry.entityId && (
            <span className="font-mono text-xs text-muted-foreground">
              {truncateId(entry.entityId)}
            </span>
          )}
          <p className="text-xs text-muted-foreground">{entry.details ?? '—'}</p>
        </div>
      </BaseCardExpandable>
      <BaseCardFooter align="end">
        {entityHref && (
          <Button variant="outline" size="icon-sm" aria-label="Ver detalle" tooltip="Ver detalle" asChild>
            <Link href={entityHref}>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        )}
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={expanded ? 'Colapsar' : 'Expandir'}
          onClick={() => setExpanded((v) => !v)}
        >
          <ChevronDown className={cn('h-4 w-4 transition-transform duration-300', expanded && 'rotate-180')} />
        </Button>
      </BaseCardFooter>
    </BaseCard>
  );
}
