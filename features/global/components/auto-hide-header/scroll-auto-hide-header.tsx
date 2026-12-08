'use client';

import { AutoHideHeader } from '@/features/global/components/auto-hide-header/auto-hide-header';
import { useAutoHideHeader } from '@/features/global/hooks/use-auto-hide-header';
import type { ScrollAutoHideHeaderProps } from '@/features/global/types/auto-hide-header.types';

/**
 * AutoHideHeader that follows the window's scroll direction by itself. For pages with no
 * provider sharing the visibility (the private area has one, see PrivateHeaderProvider).
 */
export function ScrollAutoHideHeader(props: ScrollAutoHideHeaderProps) {
  const { isVisible } = useAutoHideHeader();

  return <AutoHideHeader isVisible={isVisible} {...props} />;
}
