"use client";

import { useEffect, useState } from 'react';

import { getNaviStoreListAction } from '@/features/ai-assistant/actions/get-navi-store-list.action';
import type { NaviStoreOption } from '@/features/ai-assistant/types/ai-assistant.types';
import { saveChosenNaviStoreId } from '@/features/ai-assistant/utils/navi-store-choice.utils';

/**
 * Loads the list of stores accessible to the user (owned + active employee).
 * Validates the currently active storeId against the list and falls back to
 * the first available store if the stored id is no longer valid.
 */
export function useNaviStores(userId: string, activeStoreId: string | null, onFallback: (id: string | null) => void): NaviStoreOption[] {
  const [stores, setStores] = useState<NaviStoreOption[]>([]);

  useEffect(() => {
    let cancelled = false;
    getNaviStoreListAction(userId).then((result) => {
      if (cancelled) return;
      if (!result.hasError && result.payload) {
        const list = result.payload;
        setStores(list);
        if (activeStoreId && !list.some((s) => s.id === activeStoreId)) {
          const fallback = list[0]?.id ?? null;
          onFallback(fallback);
          if (fallback) saveChosenNaviStoreId(fallback);
        }
      }
    }).catch(() => {
      // No connection: runs on mount, so a rejection must not escape. The list stays empty.
    });
    return () => { cancelled = true; };
  // onFallback is a stable callback from the parent — intentionally omitted
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  return stores;
}
