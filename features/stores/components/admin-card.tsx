/**
 * Admin Card Component
 *
 * Card for the admin panel section showing a feature with icon, title, and subtitle.
 */


import { ChevronRight } from 'lucide-react';

import { cn } from '@/features/shadcn/utils/cn';
import type { AdminCardProps } from '@/features/stores/types';
import { Link } from '@/i18n/navigation';

export function AdminCard({
  icon: Icon,
  iconClassName,
  title,
  subtitle,
  href,
  disabled = false,
}: AdminCardProps) {
  const isNavigable = !!href && !disabled;

  const content = (
    <div
      className={cn(
        'flex items-center gap-3 rounded-xl border border-border bg-card p-4 transition-colors',
        isNavigable && 'hover:bg-muted/50 hover:border-border/80 cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      )}
    >
      <div
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
          iconClassName
        )}
      >
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-sm text-foreground truncate">{title}</p>
        <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
      </div>
      {isNavigable && (
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      )}
    </div>
  );

  if (isNavigable) {
    return <Link href={href}>{content}</Link>;
  }

  return content;
}
