'use client'

import { useCallback, useEffect, useState } from 'react'

/**
 * Keys to capture when the POS enters fullscreen.
 * The browser yields control of these keys to the page so they don't
 * trigger browser UI (new tab, print, close, etc.).
 * Released automatically when fullscreen exits.
 *
 * Keyboard Lock API: Chrome/Edge only, requires fullscreen + secure context.
 * Feature-detected at call time — degrades silently elsewhere.
 */
const KEYBOARD_LOCK_KEYS = [
  'Escape',  // prevent browser from exiting fullscreen on Esc
  'KeyW',    // Ctrl+W  — close tab
  'KeyT',    // Ctrl+T  — new tab
  'KeyN',    // Ctrl+N  — new window
  'KeyR',    // Ctrl+R  — refresh
  'KeyD',    // Ctrl+D  — bookmark
  'KeyP',    // Ctrl+P  — print
  'KeyL',    // Ctrl+L  — address bar focus
  'F5',      // refresh (function key)
  'F11',     // browser fullscreen toggle
]

type NavWithKeyboard = Navigator & {
  keyboard?: {
    lock(keyCodes?: string[]): Promise<void>
    unlock(): void
  }
}

async function lockKeys(): Promise<void> {
  const kb = (navigator as NavWithKeyboard).keyboard
  if (!kb?.lock) return
  try {
    await kb.lock(KEYBOARD_LOCK_KEYS)
  } catch {
    // Fails if fullscreen was denied or API is unsupported — safe to ignore
  }
}

function unlockKeys(): void {
  const kb = (navigator as NavWithKeyboard).keyboard
  kb?.unlock?.()
}

export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(false)

  const toggle = useCallback(async () => {
    if (!document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen()
        await lockKeys()
      } catch {
        // Browser may deny fullscreen (e.g. permissions policy)
      }
    } else {
      unlockKeys()
      document.exitFullscreen().catch(() => {})
    }
  }, [])

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', handler)
    return () => document.removeEventListener('fullscreenchange', handler)
  }, [])

  return { isFullscreen, toggle }
}
