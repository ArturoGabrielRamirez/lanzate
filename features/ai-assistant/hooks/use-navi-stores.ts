"use client";

import { useEffect, useState } from 'react';

import { getNaviStoreListAction } from '@/features/ai-assistant/actions/get-navi-store-list.action';
import { NAVI_STORE_STORAGE_KEY } from '@/features/ai-assistant/constants';
import type { NaviStoreOption } from '@/features/ai-assistant/types/ai-assistant.types';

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
          try { if (fallback) localStorage.setItem(NAVI_STORE_STORAGE_KEY, fallback); } catch { /* ignore */ }
        }
      }
    });
    return () => { cancelled = true; };
  // onFallback is a stable callback from the parent — intentionally omitted
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  return stores;
}
