import { Bell } from 'lucide-react';

import { Badge } from '@/features/global/components/badge/badge';
import { COUNTER_BADGE_CLASSNAME } from '@/features/global/constants/badge.constants';

export function BellWithBadge({ count }: { count: number }) {
  return (
    <div className="relative inline-flex">
      <Bell className="h-5 w-5" aria-hidden="true" />
      {count > 0 && (
        <Badge shape="circle" variant="primary" className={COUNTER_BADGE_CLASSNAME}>
          {count > 99 ? '99+' : count}
        </Badge>
      )}
    </div>
  );
}
