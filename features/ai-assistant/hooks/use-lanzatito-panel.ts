"use client";

/**
 * useLanzatitoPanel Hook
 *
 * Manages the open/closed state of the Lanzatito AI assistant panel,
 * persisting it to localStorage to survive page refreshes.
 *
 * Reads the persisted state on mount via `useLayoutEffect` to avoid
 * a flash of the wrong initial state (same pattern as private-header-provider.tsx).
 *
 * Returns `{ isOpen, open, close, toggle }` for controlled usage by AiAssistantPanel.
 */

import { useCallback, useLayoutEffect, useState } from 'react';

import { PANEL_LOCALSTORAGE_KEY } from '@/features/ai-assistant/constants/ai-assistant.constants';

interface UseLanzatitoPanelResult {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
}

export function useLanzatitoPanel(): UseLanzatitoPanelResult {
  const [isOpen, setIsOpen] = useState(false);

  // Read the persisted open/closed state on mount without causing a flicker.
  // useLayoutEffect fires synchronously after DOM mutations but before the browser
  // paints, so the initial state is applied before the user sees the panel.
  useLayoutEffect(() => {
    try {
      const stored = localStorage.getItem(PANEL_LOCALSTORAGE_KEY);
      if (stored === 'true') {
        setIsOpen(true);
      }
    } catch {
      // localStorage may not be available (e.g. in incognito with strict settings)
      // Fall back to the default closed state silently.
    }
  }, []);

  const open = useCallback(() => {
    setIsOpen(true);
    try {
      localStorage.setItem(PANEL_LOCALSTORAGE_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
    try {
      localStorage.setItem(PANEL_LOCALSTORAGE_KEY, 'false');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggle = useCallback(() => {
    setIsOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PANEL_LOCALSTORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  return { isOpen, open, close, toggle };
}
