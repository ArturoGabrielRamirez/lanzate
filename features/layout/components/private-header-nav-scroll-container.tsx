'use client';

import { LAYOUT_NEW_SALE_ROUTE } from '@/features/layout/constants/routes';
import { cn } from '@/features/shadcn/utils/cn';
import { usePathname } from '@/i18n/navigation';

interface PrivateHeaderNavScrollContainerProps {
  children: React.ReactNode;
}

/**
 * Centers the nav bar on the page's standard wide container, bounded by a
 * pair of vertical rules at its edges — matching the technical-drawing grid
 * used across the public industrial pages. The solid fill itself lives on
 * PrivateHeaderShell's outer edge-to-edge header, not here.
 *
 * On the POS (/new-sale) below xl the bar is the full width minus the 1rem
 * side padding, like the POS frame under it (Tailwind's `container` would
 * cap it at 640/768/1024 px there).
 */
export function PrivateHeaderNavScrollContainer({
  children,
}: PrivateHeaderNavScrollContainerProps) {
  const pathname = usePathname();
  const isPos = pathname === LAYOUT_NEW_SALE_ROUTE;

  return (
    <nav className="w-full">
      <div
        className={cn(
          'container z-10 mx-auto grid h-16 grid-cols-[1fr_auto_auto] items-center border-x border-border px-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]',
          isPos && 'max-xl:w-[calc(100%-2rem)] max-xl:max-w-none!',
        )}
      >
        {children}
      </div>
    </nav>
  );
}
