'use client'

import { useContext } from 'react'

import { PosStartupContext } from '@/features/sales/context/pos-startup-context'
import type { PosStartupContextValue } from '@/features/sales/types/pos-startup.types'

/** What the POS startup loaded (stores and the chosen store's data); inside `PosStartupProvider`. */
export function usePosStartup(): PosStartupContextValue {
  const ctx = useContext(PosStartupContext)
  if (!ctx) {
    throw new Error('usePosStartup must be used within PosStartupProvider')
  }
  return ctx
}
