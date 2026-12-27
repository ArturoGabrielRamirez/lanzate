'use client';

import { useCallback, useSyncExternalStore } from 'react';

import {
  APP_INSTALLED_EVENT,
  APP_INSTALLED_GLOBAL,
  INSTALL_PROMPT_CAPTURED_EVENT,
  INSTALL_PROMPT_GLOBAL,
} from '@/features/offline/constants/install-prompt-capture.constants';
import {
  detectInstallPlatform,
  type InstallPlatform,
} from '@/features/offline/utils/detect-install-platform';

/** The `beforeinstallprompt` event (Chromium only, not in the DOM lib types). */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface InstallPromptState {
  platform: InstallPlatform;
  isInstalled: boolean;
  deferredPrompt: BeforeInstallPromptEvent | null;
}

export interface UseInstallPromptResult {
  /** A Chromium browser gave us the install event and the app is not installed: `promptInstall` works. */
  canPromptInstall: boolean;
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  platform: InstallPlatform;
  isInstalled: boolean;
}

const SERVER_STATE: InstallPromptState = { platform: 'other', isInstalled: false, deferredPrompt: null };

/**
 * `beforeinstallprompt` fires once, early, and the install button lives in a menu that mounts later. The private
 * layout renders an inline script that captures the event before hydration (`InstallPromptCapture`); this module-level
 * store takes the saved event when it loads and keeps listening, and the hook only reads it.
 */
let state: InstallPromptState = SERVER_STATE;
const listeners = new Set<() => void>();

function setState(next: InstallPromptState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function readIsStandalone(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia('(display-mode: standalone)').matches;
}

function readPlatform(): Pick<InstallPromptState, 'platform' | 'isInstalled'> {
  return detectInstallPlatform({
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    maxTouchPoints: navigator.maxTouchPoints,
    isStandalone: readIsStandalone(),
  });
}

type CaptureWindow = Window & {
  [INSTALL_PROMPT_GLOBAL]?: BeforeInstallPromptEvent | null;
  [APP_INSTALLED_GLOBAL]?: boolean;
};

/** The event kept by the early capture script (see `install-prompt-capture.constants.ts`), if it already fired. */
function readCapturedPrompt(): BeforeInstallPromptEvent | null {
  return (window as CaptureWindow)[INSTALL_PROMPT_GLOBAL] ?? null;
}

function handlePrompt(event: BeforeInstallPromptEvent | null) {
  if (event) {
    setState({ ...state, deferredPrompt: event });
  }
}

function handleInstalled() {
  setState({ ...state, isInstalled: true, deferredPrompt: null });
}

if (typeof window !== 'undefined') {
  const base = readPlatform();
  const alreadyInstalled = (window as CaptureWindow)[APP_INSTALLED_GLOBAL] === true;

  state = {
    ...base,
    isInstalled: base.isInstalled || alreadyInstalled,
    deferredPrompt: alreadyInstalled ? null : readCapturedPrompt(),
  };

  // Events the early script captured after this module loaded.
  document.addEventListener(INSTALL_PROMPT_CAPTURED_EVENT, () => handlePrompt(readCapturedPrompt()));
  document.addEventListener(APP_INSTALLED_EVENT, handleInstalled);

  // Fallback when the early script is not on the page: listen directly.
  window.addEventListener('beforeinstallprompt', (event) => {
    // Keep the event to show our own button instead of the browser's mini-infobar.
    event.preventDefault();
    handlePrompt(event as BeforeInstallPromptEvent);
  });

  window.addEventListener('appinstalled', handleInstalled);

  window.matchMedia('(display-mode: standalone)').addEventListener('change', () => {
    setState({ ...state, ...readPlatform() });
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return state;
}

function getServerSnapshot() {
  return SERVER_STATE;
}

/**
 * Install state of the app (spec 4.11): which install flow applies to this device, whether the app is already
 * installed, and, on Chromium, a `promptInstall` that opens the native install dialog.
 */
export function useInstallPrompt(): UseInstallPromptResult {
  const current = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const promptInstall = useCallback(async () => {
    const event = state.deferredPrompt;

    if (!event) {
      return 'unavailable' as const;
    }

    // The event can be used once: drop it whatever the person answers.
    (window as CaptureWindow)[INSTALL_PROMPT_GLOBAL] = null;
    setState({ ...state, deferredPrompt: null });
    await event.prompt();
    const choice = await event.userChoice;
    return choice.outcome;
  }, []);

  return {
    canPromptInstall: current.deferredPrompt !== null && !current.isInstalled,
    promptInstall,
    platform: current.platform,
    isInstalled: current.isInstalled,
  };
}
