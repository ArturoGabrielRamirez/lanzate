'use client';

import { useSyncExternalStore } from 'react';

/**
 * Attribute that react-remove-scroll-bar puts on <body> while a Radix modal layer is open:
 * Dialog, AlertDialog, Sheet, Drawer (vaul is built on Radix Dialog), and modal
 * DropdownMenu / Select. Its value is a counter, so nested layers keep it until the last one closes.
 */
const SCROLL_LOCK_ATTRIBUTE = 'data-scroll-locked';

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.body, { attributes: true, attributeFilter: [SCROLL_LOCK_ATTRIBUTE] });
  return () => observer.disconnect();
}

function getSnapshot() {
  return document.body.hasAttribute(SCROLL_LOCK_ATTRIBUTE);
}

function getServerSnapshot() {
  return false;
}

/**
 * useIsModalOpen
 *
 * True while any Radix modal layer (dialog, drawer, sheet, modal menu or select) is open.
 * Unlike `modalDepth`, it needs no opt-in from each dialog and re-renders when the state changes,
 * so floating UI (like Navi's speech bubble) can step aside while the user is inside a modal.
 */
export function useIsModalOpen(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
