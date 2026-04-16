'use client';

import { useEffect, useState } from 'react';

import type { ListLayout } from '@/features/global/types/list-layout.types';

interface UseListLayoutOptions {
  mobileBreakpoint?: number;
  desktopDefault?: ListLayout;
  mobileDefault?: ListLayout;
}

const DEFAULT_MOBILE_BREAKPOINT = 768;

export function useListLayout({
  mobileBreakpoint = DEFAULT_MOBILE_BREAKPOINT,
  desktopDefault = 'row',
  mobileDefault = 'grid',
}: UseListLayoutOptions = {}) {
  const [layout, setLayout] = useState<ListLayout>(desktopDefault);

  useEffect(() => {
    if (window.innerWidth < mobileBreakpoint) {
      setLayout(mobileDefault);
    }
  }, [mobileBreakpoint, mobileDefault]);

  return { layout, setLayout };
}
