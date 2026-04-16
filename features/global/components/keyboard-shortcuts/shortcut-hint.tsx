'use client'

import type { ReactNode } from 'react'

import { cn } from '@/features/shadcn/utils/cn'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import { Badge } from '@/features/shadcn/components/ui/badge'
import type { ShortcutHintProps, InlineShortcutProps, ShortcutBadgeProps } from '@/features/global/types/keyboard-shortcuts.types'

/**
 * ShortcutHint
 *
 * Renders a Badge containing `kbd` elements for all keys in the combo.
 * Visible only in 'inline' mode (each shortcut shown next to its action).
 * Hidden in 'bar' mode (bar handles discovery) and 'disabled' mode.
 *
 * The `force` prop bypasses mode checks — used for the re-enable corner indicator.
 * Hidden on mobile via `hidden lg:inline-flex`.
 */
function ShortcutHint({ keys, label, variant = 'secondary', size = 'sm', className, force = false }: ShortcutHintProps) {
  const { hintMode } = useKeyboardShortcutsStore()

  if (!force && hintMode !== 'inline') return null

  return (
    <Badge
      variant={variant}
      className={cn(
        'hidden lg:inline-flex items-center gap-1 font-mono select-none',
        size === 'sm' ? 'text-xs' : 'text-sm',
        className
      )}
    >
      {label && <span className="mr-1 text-muted-foreground">{label}</span>}
      {keys.map((key, index) => (
        <span key={index} className="inline-flex items-center">
          {index > 0 && <span className="mx-0.5 text-muted-foreground">+</span>}
          <kbd className="px-1.5 py-0.5 bg-background/50 rounded text-xs font-semibold border border-border/50">
            {key}
          </kbd>
        </span>
      ))}
    </Badge>
  )
}

/**
 * InlineShortcut
 *
 * Compact inline `kbd` rendering for embedding inside buttons or adjacent to actions.
 * Visible only in 'inline' mode. Hidden on mobile.
 */
function InlineShortcut({ keys, className }: InlineShortcutProps) {
  const { hintMode } = useKeyboardShortcutsStore()

  if (hintMode !== 'inline') return null

  return (
    <span
      className={cn(
        'hidden lg:inline-flex items-center gap-0.5 ml-2',
        className
      )}
    >
      {keys.map((key, index) => (
        <span key={index} className="inline-flex items-center">
          {index > 0 && <span className="mx-0.5 text-muted-foreground">+</span>}
          <kbd className="px-1.5 py-0.5 text-xs font-semibold bg-muted/50 text-muted-foreground border border-border/50 rounded">
            {key}
          </kbd>
        </span>
      ))}
    </span>
  )
}

/**
 * ShortcutBadge
 *
 * Tiny absolute-positioned badge showing just the key letter (no modifier).
 * Parent must have `relative` positioning.
 * Only visible in 'inline' mode on desktop.
 * Default position: bottom-right corner. Override via className.
 */
function ShortcutBadge({ letter, className }: ShortcutBadgeProps) {
  const { hintMode } = useKeyboardShortcutsStore()
  if (hintMode !== 'inline') return null
  return (
    <span
      className={cn(
        'hidden lg:flex absolute items-center justify-center',
        'min-w-[14px] h-[14px] px-0.5',
        'text-[9px] font-bold font-mono leading-none',
        'bg-background/90 text-foreground border border-border/60 rounded-sm shadow-sm',
        'pointer-events-none select-none z-10',
        '-bottom-1 -right-1',
        className
      )}
    >
      {letter}
    </span>
  )
}

/**
 * WithShortcut
 *
 * Wraps any element in a `relative` div and appends a `ShortcutBadge`.
 * Use this when you can't add `shortcutKey` directly to a Button or Item
 * (e.g. icon-only third-party components, custom triggers).
 *
 * Parent must NOT already be `relative` — this component adds it.
 */
function WithShortcut({
  letter,
  children,
  className,
}: {
  letter: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('relative', className)}>
      {children}
      <ShortcutBadge letter={letter} />
    </div>
  )
}

export { ShortcutHint, InlineShortcut, ShortcutBadge, WithShortcut }
