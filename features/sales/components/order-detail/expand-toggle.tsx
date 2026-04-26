'use client';

import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import { useBaseCardContext } from '@/features/global/hooks/use-base-card-context';
import { cn } from '@/features/shadcn/utils/cn';

export function ExpandToggle() {
  const t = useTranslations('orders');
  const { expanded, onToggleExpand } = useBaseCardContext();

  return (
    <Button
      variant="outline"
      size="icon-xs"
      onClick={onToggleExpand}
      aria-label={expanded ? t('detail.timeline.collapse') : t('detail.timeline.expand')}
    >
      <ChevronDown
        className={cn(
          'h-3.5 w-3.5 transition-transform duration-300',
          expanded && 'rotate-180',
        )}
      />
    </Button>
  );
}
