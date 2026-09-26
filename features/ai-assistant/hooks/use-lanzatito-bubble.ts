"use client";

/**
 * useLanzatitoBubble — Proactive Speech Bubble Hook
 *
 * After BUBBLE_DELAY_MS of the panel being closed, shows a proactive message bubble.
 * Persists "no mostrar más" to localStorage so dismissed users never see it again.
 * Auto-dismisses after AUTO_DISMISS_MS.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

const BUBBLE_DELAY_MS = 45_000; // 45 seconds idle before showing
const AUTO_DISMISS_MS = 8_000;  // auto-hide after 8 seconds
const STORAGE_KEY = 'lanzatito-bubble-dismissed';

const MESSAGES = [
  '¿Tenés alguna duda sobre tu tienda?',
  '¿Querés cargar un producto nuevo? ¡Te ayudo!',
  'Podés consultarme sobre tus ventas y métricas.',
  '¿Necesitás ayuda con tus órdenes?',
  '¿Configuraste tu sucursal? ¡Puedo guiarte!',
] as const;

interface UseLanzatitoBubbleResult {
  isVisible: boolean;
  message: string;
  neverShow: boolean;
  dismiss: () => void;
  dismissForever: () => void;
  restoreMessages: () => void;
}

export function useLanzatitoBubble(isPanelOpen: boolean): UseLanzatitoBubbleResult {
  const [isVisible, setIsVisible] = useState(false);
  const [message, setMessage] = useState<string>(MESSAGES[0]);
  const [neverShow, setNeverShow] = useState(false);
  const autoDismissRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Read localStorage on mount
  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) === 'true') setNeverShow(true);
    } catch {}
  }, []);

  // Start idle timer when panel closes; clear when panel opens or neverShow
  useEffect(() => {
    if (isPanelOpen || neverShow) {
      setIsVisible(false);
      return;
    }

    const timer = setTimeout(() => {
      const idx = Math.floor(Math.random() * MESSAGES.length);
      setMessage(MESSAGES[idx]);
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
      localStorage.setItem(STORAGE_KEY, 'true');
    } catch {}
    setNeverShow(true);
    setIsVisible(false);
  }, []);

  const restoreMessages = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
    setNeverShow(false);
  }, []);

  return { isVisible, message, neverShow, dismiss, dismissForever, restoreMessages };
}
