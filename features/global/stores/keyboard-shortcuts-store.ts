'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import type { HintMode, KeyboardShortcutsStore } from '@/features/global/types/keyboard-shortcuts.types'

const HINT_MODE_CYCLE: HintMode[] = ['bar', 'inline', 'disabled']

export const useKeyboardShortcutsStore = create<KeyboardShortcutsStore>()(
  persist(
    (set, get) => ({
      hintMode: 'bar',

      setHintMode: (mode) => set({ hintMode: mode }),

      toggleHintMode: () => {
        const currentIndex = HINT_MODE_CYCLE.indexOf(get().hintMode)
        const nextIndex = (currentIndex + 1) % HINT_MODE_CYCLE.length
        set({ hintMode: HINT_MODE_CYCLE[nextIndex] })
      },
    }),
    {
      name: 'keyboard-shortcuts-storage',
      // Migrate persisted values that no longer exist in the cycle (e.g. old 'never'/'always')
      onRehydrateStorage: () => (state) => {
        if (state && !HINT_MODE_CYCLE.includes(state.hintMode)) {
          state.hintMode = 'bar'
        }
      },
    }
  )
)
