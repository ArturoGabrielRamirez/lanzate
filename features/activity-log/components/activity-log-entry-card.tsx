import { formatDistanceToNow } from 'date-fns';

import { ACTION_LABELS } from '@/features/activity-log/constants';
import { ENTITY_BADGE_CLASS, FALLBACK_BADGE_CLASS } from '@/features/activity-log/constants/activity-log-ui.constants';
import type { ActivityLogEntryCardProps } from '@/features/activity-log/types';
import { truncateId } from '@/features/activity-log/utils';
import { Avatar } from '@/features/global/components/avatar/avatar';
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Badge } from '@/features/shadcn/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/features/shadcn/components/ui/tooltip';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * ActivityLogCardRow Component
 *
 * Displays a single activity log entry as a grid row, aligned with the
 * BaseSurface column headers in ActivityLogContainer.
 *
 * Desktop grid: Avatar | User/Action | Type badge | EntityId | Details | Date
 * Mobile: collapsed card layout showing key info.
 */
export function ActivityLogCardRow({ entry }: ActivityLogEntryCardProps) {
  const displayName = entry.user.username;
  const avatarFallback = displayName?.[0] ?? entry.user.email[0] ?? '?';
  const actionLabel = ACTION_LABELS[entry.action] ?? entry.action;
  const badgeClass = ENTITY_BADGE_CLASS[entry.entityType] ?? FALLBACK_BADGE_CLASS;
  const relativeTime = formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true });
  const fullDate = new Date(entry.createdAt).toLocaleString();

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
        'md:grid! md:grid-cols-[2fr_1.5fr_1fr_1fr_1fr]',
        'md:*:data-[slot=base-card-content]:border-l',
      )}
    >
      {/* Mobile layout */}
      <BaseCardContent className="flex w-full flex-none basis-full items-center gap-3 md:hidden">
        <Avatar size="sm" fallback={avatarFallback} alt={displayName} />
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

      {/* Desktop: Column 1 — Avatar + User + Action (same as ProductCardRow icon+title+description) */}
      <BaseCardHeader
        className="hidden md:flex"
        icon={<Avatar size="sm" fallback={avatarFallback} alt={displayName} />}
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
    </BaseCard>
  );
}
