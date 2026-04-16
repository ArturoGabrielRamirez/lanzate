'use client'

import { useCallback, useEffect, useState } from 'react'

import { KEYBOARD_LOCK_KEYS } from '@/features/sales/constants/pos'
import type { NavWithKeyboard } from '@/features/sales/types/pos.types'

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
