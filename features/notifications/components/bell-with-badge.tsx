import { Bell } from 'lucide-react';

import { Badge } from '@/features/shadcn/components/ui/badge';
import { cn } from '@/features/shadcn/utils/cn';

export function BellWithBadge({ count }: { count: number }) {
  return (
    <div className="relative inline-flex">
      <Bell className="h-5 w-5" aria-hidden="true" />
      {count > 0 && (
        <Badge
          className={cn(
            'absolute -top-2 -right-2 h-4 min-w-4 px-1 text-[10px] leading-none',
            'flex items-center justify-center pointer-events-none',
          )}
          variant="default"
        >
          {count > 99 ? '99+' : count}
        </Badge>
      )}
    </div>
  );
}
