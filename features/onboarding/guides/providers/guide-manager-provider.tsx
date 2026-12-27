'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

import type { GuideManagerContextValue } from '@/features/onboarding/guides/types/guides.types';

import type { ReactNode } from 'react';

interface GuideClaim {
  id: string;
  priority: number;
  /** Arrival order, to break ties between equal priorities. */
  order: number;
}

/** Outside the provider nobody has the turn: a loose component in a test must not break. */
const INERT_VALUE: GuideManagerContextValue = {
  activeId: null,
  claim: () => {},
  release: () => {},
};

const GuideManagerContext = createContext<GuideManagerContextValue>(INERT_VALUE);

function pickActive(claims: GuideClaim[]): string | null {
  let best: GuideClaim | null = null;
  for (const claim of claims) {
    if (!best || claim.priority < best.priority || (claim.priority === best.priority && claim.order < best.order)) {
      best = claim;
    }
  }
  return best?.id ?? null;
}

/**
 * One covering guide at a time. Overlay guides (welcome dialog, tours, "store ready") claim the turn
 * with a priority; the lowest number wins and the rest wait until it is released. Nothing is
 * persisted: a claim lives only as long as the component that made it.
 */
export function GuideManagerProvider({ children }: { children: ReactNode }) {
  const [claims, setClaims] = useState<GuideClaim[]>([]);
  const orderRef = useRef(0);

  const claim = useCallback((id: string, priority: number) => {
    setClaims((current) => {
      const existing = current.find((item) => item.id === id);
      if (existing?.priority === priority) return current;
      if (existing) return current.map((item) => (item.id === id ? { ...item, priority } : item));
      orderRef.current += 1;
      return [...current, { id, priority, order: orderRef.current }];
    });
  }, []);

  const release = useCallback((id: string) => {
    setClaims((current) => (current.some((item) => item.id === id) ? current.filter((item) => item.id !== id) : current));
  }, []);

  const activeId = useMemo(() => pickActive(claims), [claims]);
  const value = useMemo(() => ({ activeId, claim, release }), [activeId, claim, release]);

  return <GuideManagerContext.Provider value={value}>{children}</GuideManagerContext.Provider>;
}

export function useGuideManager(): GuideManagerContextValue {
  return useContext(GuideManagerContext);
}
