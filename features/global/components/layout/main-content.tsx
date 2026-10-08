'use client';

import { useBottomNav } from '@/features/global/hooks/use-bottom-nav';
import type { MainContentProps } from '@/features/global/types/container.types';
import { cn } from '@/features/shadcn/utils/cn';

export function MainContent({ children }: MainContentProps) {
  const { isHidden } = useBottomNav();
  return (
    <main className={cn('flex flex-col grow', !isHidden && 'pb-24 md:pb-0')}>
      {children}
    </main>
  );
}
