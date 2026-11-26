"use client"

import { useEffect, useRef } from 'react'

/**
 * Focuses the first input or textarea inside it once it mounts. The panels of the checkout rows
 * (popover on desktop, bottom sheet on phones) only mount their content while open, so this runs
 * each time one opens. The small delay lets the sheet finish sliding in before the keyboard shows.
 */
export function FocusFirstField({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      ref.current?.querySelector<HTMLElement>('input, textarea')?.focus()
    }, 60)
    return () => clearTimeout(timer)
  }, [])

  return <div ref={ref}>{children}</div>
}
