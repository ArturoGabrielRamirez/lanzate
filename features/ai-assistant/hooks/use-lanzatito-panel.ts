"use client";

/**
 * useLanzatitoPanel Hook
 *
 * Manages the open/closed state of the Lanzatito AI assistant panel.
 * Persists to localStorage so the state survives page refreshes.
 *
 * Multiple instances (AiAssistantPanel + LanzatitoChatCard) stay in sync via
 * a custom DOM event ('lanzatito:panel'). The broadcast is deferred with
 * queueMicrotask to avoid React's "setState during render" warning.
 */

import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

import { PANEL_LOCALSTORAGE_KEY } from '@/features/ai-assistant/constants/ai-assistant.constants';

interface UseLanzatitoPanelResult {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
}

const SYNC_EVENT = 'lanzatito:panel';

function persist(value: boolean) {
  try {
    localStorage.setItem(PANEL_LOCALSTORAGE_KEY, String(value));
  } catch {}
}

function broadcast(value: boolean) {
  // Defer to next microtask to avoid React's "setState during render" warning
  // when another component is listening via a custom event handler.
  queueMicrotask(() => {
    window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: { open: value } }));
  });
}

export function useLanzatitoPanel(): UseLanzatitoPanelResult {
  const [isOpen, setIsOpen] = useState(false);

  useLayoutEffect(() => {
    try {
      if (localStorage.getItem(PANEL_LOCALSTORAGE_KEY) === 'true') setIsOpen(true);
    } catch {}
  }, []);

  useEffect(() => {
    const handler = (e: CustomEvent<{ open: boolean }>) => {
      setIsOpen(e.detail.open);
    };
    window.addEventListener(SYNC_EVENT, handler as EventListener);
    return () => window.removeEventListener(SYNC_EVENT, handler as EventListener);
  }, []);

  const open = useCallback(() => {
    setIsOpen(true);
    persist(true);
    broadcast(true);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
    persist(false);
    broadcast(false);
  }, []);

  const toggle = useCallback(() => {
    setIsOpen((prev) => {
      const next = !prev;
      persist(next);
      broadcast(next);
      return next;
    });
  }, []);

  return { isOpen, open, close, toggle };
}
