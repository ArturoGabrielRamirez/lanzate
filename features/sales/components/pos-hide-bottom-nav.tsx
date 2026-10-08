'use client';

import { useEffect } from 'react';

import { useBottomNav } from '@/features/global/hooks/use-bottom-nav';

export function PosHideBottomNav() {
  const { setIsHidden } = useBottomNav();
  useEffect(() => {
    setIsHidden(true);
    return () => setIsHidden(false);
  }, [setIsHidden]);
  return null;
}
