import type { ReactNode } from 'react'

export interface LocaleProvidersProps {
  locale?: string
  messages: Record<string, unknown>
  children: ReactNode
}
