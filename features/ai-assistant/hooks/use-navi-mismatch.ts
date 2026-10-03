"use client";

import { useEffect, useState } from 'react';

import type { NaviStoreOption } from '@/features/ai-assistant/types/ai-assistant.types';

interface UseNaviMismatchParams {
  pathname: string;
  stores: NaviStoreOption[];
  activeStoreId: string | null;
  messagesRef: React.MutableRefObject<unknown[]>;
  handleStoreChange: (storeId: string) => void;
}

/**
 * Detects when the user browses a store page whose subdomain differs from
 * Navi's currently active store context.
 *
 * - Auto-switches if there is no active conversation (messages empty).
 * - Exposes `mismatchStore` for the UI to render a banner when there IS
 *   an active conversation so the user can decide whether to switch.
 */
export function useNaviMismatch({
  pathname,
  stores,
  activeStoreId,
  messagesRef,
  handleStoreChange,
}: UseNaviMismatchParams) {
  const [mismatchStore, setMismatchStore] = useState<NaviStoreOption | null>(null);

  const urlStoreSubdomain = pathname.match(/\/stores\/([^/]+)/)?.[1] ?? null;

  useEffect(() => {
    if (!urlStoreSubdomain || !stores.length) return;

    const urlStore = stores.find((s) => s.subdomain === urlStoreSubdomain);
    if (!urlStore) return;

    if (urlStore.id === activeStoreId) {
      setMismatchStore(null);
      return;
    }

    if (messagesRef.current.length === 0) {
      handleStoreChange(urlStore.id);
    } else {
      setMismatchStore(urlStore);
    }
  // messagesRef intentionally excluded — react only to navigation/store changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlStoreSubdomain, activeStoreId, stores, handleStoreChange]);

  return { mismatchStore, setMismatchStore };
}
