"use client";

/**
 * useNaviBubble — Proactive Speech Bubble Hook
 *
 * After BUBBLE_DELAY_MS of the panel being closed, shows a proactive message bubble.
 * When `pathname` is provided, selects messages from BUBBLE_MESSAGES_BY_ROUTE for the
 * current route segment; falls back to BUBBLE_MESSAGES when no route key matches.
 * Persists "no mostrar más" to localStorage so dismissed users never see it again.
 * Auto-dismisses after AUTO_DISMISS_MS.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { BUBBLE_DELAY_MS, AUTO_DISMISS_MS, BUBBLE_STORAGE_KEY, BUBBLE_MESSAGES, BUBBLE_MESSAGES_BY_ROUTE } from '@/features/ai-assistant/constants/ai-assistant.constants';
import type { UseNaviBubbleResult } from '@/features/ai-assistant/types/ai-assistant.types';

export function useNaviBubble(isPanelOpen: boolean, pathname?: string): UseNaviBubbleResult {
  const [isVisible, setIsVisible] = useState(false);
  const [message, setMessage] = useState<string>(BUBBLE_MESSAGES[0]);
  const [neverShow, setNeverShow] = useState(false);
  const autoDismissRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Read localStorage on mount
  useEffect(() => {
    try {
      if (localStorage.getItem(BUBBLE_STORAGE_KEY) === 'true') setNeverShow(true);
    } catch {}
  }, []);

  // Start idle timer when panel closes; clear when panel opens or neverShow
  useEffect(() => {
    if (isPanelOpen || neverShow) {
      setIsVisible(false);
      return;
    }

    const timer = setTimeout(() => {
      // Select route-specific messages when pathname matches a known key
      let messagePool: readonly string[] = BUBBLE_MESSAGES;
      if (pathname) {
        for (const key of Object.keys(BUBBLE_MESSAGES_BY_ROUTE)) {
          if (pathname.includes(key)) {
            messagePool = BUBBLE_MESSAGES_BY_ROUTE[key];
            break;
          }
        }
      }
      const idx = Math.floor(Math.random() * messagePool.length);
      setMessage(messagePool[idx]);
      setIsVisible(true);
    }, BUBBLE_DELAY_MS);

    return () => clearTimeout(timer);
  }, [isPanelOpen, neverShow, pathname]);

  // Auto-dismiss after showing
  useEffect(() => {
    if (!isVisible) return;
    autoDismissRef.current = setTimeout(() => setIsVisible(false), AUTO_DISMISS_MS);
    return () => {
      if (autoDismissRef.current) clearTimeout(autoDismissRef.current);
    };
  }, [isVisible]);

  const dismiss = useCallback(() => setIsVisible(false), []);

  const dismissForever = useCallback(() => {
    try {
      localStorage.setItem(BUBBLE_STORAGE_KEY, 'true');
    } catch {}
    setNeverShow(true);
    setIsVisible(false);
  }, []);

  const restoreMessages = useCallback(() => {
    try {
      localStorage.removeItem(BUBBLE_STORAGE_KEY);
    } catch {}
    setNeverShow(false);
  }, []);

  return { isVisible, message, neverShow, dismiss, dismissForever, restoreMessages };
}
