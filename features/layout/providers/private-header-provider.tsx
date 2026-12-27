'use client';

import { useMemo } from 'react';

import { useAutoHideHeader } from '@/features/global/hooks/use-auto-hide-header';
import { PrivateHeaderContext } from '@/features/layout/contexts/private-header-context';
import type {
  PrivateHeaderContextValue,
  PrivateHeaderProviderProps,
} from '@/features/layout/types/private-header.types';

/**
 * PrivateHeaderProvider
 *
 * Shares the private header's show/hide state (scroll direction, see useAutoHideHeader)
 * as context so other parts of the private app can react to it.
 */
export function PrivateHeaderProvider({ children }: PrivateHeaderProviderProps) {
  const { isVisible, setVisible } = useAutoHideHeader();

  const value: PrivateHeaderContextValue = useMemo(
    () => ({ isVisible, setVisible }),
    [isVisible, setVisible]
  );

  return <PrivateHeaderContext.Provider value={value}>{children}</PrivateHeaderContext.Provider>;
}
