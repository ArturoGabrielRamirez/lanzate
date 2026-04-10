import { formatDistanceToNow } from 'date-fns';

import { ACTION_LABELS } from '@/features/activity-log/constants';
import { ENTITY_BADGE_CLASS, FALLBACK_BADGE_CLASS } from '@/features/activity-log/constants/activity-log-ui.constants';
import type { ActivityLogEntryCardProps } from '@/features/activity-log/types';
import { truncateId } from '@/features/activity-log/utils';
import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/shadcn/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/features/shadcn/components/ui/tooltip';
import { cn } from '@/features/shadcn/utils/cn';



/**
 * ActivityLogEntryCard Component
 *
 * Displays a single activity log entry as a horizontal card row.
 * Layout: Avatar → user + action → entity badge → entityId → details → timestamp
 */
export function ActivityLogEntryCard({ entry }: ActivityLogEntryCardProps) {
  const displayName = entry.user.username;
  const avatarFallback = displayName?.[0] ?? entry.user.email[0] ?? '?';
  const actionLabel = ACTION_LABELS[entry.action] ?? entry.action;
  const badgeClass = ENTITY_BADGE_CLASS[entry.entityType] ?? FALLBACK_BADGE_CLASS;
  const relativeTime = formatDistanceToNow(new Date(entry.createdAt), {
    addSuffix: true,
  });
  const fullDate = new Date(entry.createdAt).toLocaleString();

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm">
      {/* User avatar */}
      <Avatar
        size="sm"
        fallback={avatarFallback}
        alt={displayName}
      />

      {/* User name + action label */}
      <div className="flex min-w-0 flex-col">
        <span className="font-medium leading-tight">{displayName}</span>
        <span className="text-xs text-muted-foreground">{actionLabel}</span>
      </div>

      {/* Entity type badge */}
      <Badge
        variant="outline"
        className={cn('shrink-0 text-xs font-medium', badgeClass)}
      >
        {entry.entityType}
      </Badge>

      {/* Truncated entity id */}
      <span
        className="shrink-0 font-mono text-xs text-muted-foreground"
        title={entry.entityId ?? ''}
      >
        {entry.entityId ? truncateId(entry.entityId) : '—'}
      </span>

      {/* Details string */}
      {entry.details && (
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
          {entry.details}
        </span>
      )}

      {/* Relative timestamp with full date tooltip */}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <time
              dateTime={new Date(entry.createdAt).toISOString()}
              className="ml-auto shrink-0 text-xs text-muted-foreground"
            >
              {relativeTime}
            </time>
          </TooltipTrigger>
          <TooltipContent>
            <p>{fullDate}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}
