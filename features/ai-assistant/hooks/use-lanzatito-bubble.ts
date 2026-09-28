"use client";

/**
 * useLanzatitoBubble — Proactive Speech Bubble Hook
 *
 * After BUBBLE_DELAY_MS of the panel being closed, shows a proactive message bubble.
 * Persists "no mostrar más" to localStorage so dismissed users never see it again.
 * Auto-dismisses after AUTO_DISMISS_MS.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { BUBBLE_DELAY_MS, AUTO_DISMISS_MS, BUBBLE_STORAGE_KEY, BUBBLE_MESSAGES } from '@/features/ai-assistant/constants/ai-assistant.constants';
import type { UseLanzatitoBubbleResult } from '@/features/ai-assistant/types/ai-assistant.types';

export function useLanzatitoBubble(isPanelOpen: boolean): UseLanzatitoBubbleResult {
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
      const idx = Math.floor(Math.random() * BUBBLE_MESSAGES.length);
      setMessage(BUBBLE_MESSAGES[idx]);
      setIsVisible(true);
    }, BUBBLE_DELAY_MS);

    return () => clearTimeout(timer);
  }, [isPanelOpen, neverShow]);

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
