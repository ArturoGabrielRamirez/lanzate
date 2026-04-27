'use client'

import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import type { ShortcutHintProps, InlineShortcutProps, ShortcutBadgeProps, WithShortcutProps } from '@/features/global/types/keyboard-shortcuts.types'
import { Badge } from '@/features/shadcn/components/ui/badge'
import { cn } from '@/features/shadcn/utils/cn'

// ─── Shared kbd chip ──────────────────────────────────────────────────────────

function KbdChip({ keyLabel, size = 'sm', outline = false }: { keyLabel: string; size?: 'sm' | 'md'; outline?: boolean }) {
  return (
    <kbd
      className={cn(
        'inline-flex items-center justify-center rounded font-mono font-semibold leading-none select-none',
        size === 'sm' ? 'text-[11px] h-5 px-1.5' : 'text-xs h-6 px-2',
        outline
          ? 'border border-border/70 bg-transparent text-foreground'
          : 'border border-border/50 bg-muted text-foreground'
      )}
    >
      {keyLabel}
    </kbd>
  )
}

// ─── KeyCombo: renders one or more keys joined by "+" or "/" ─────────────────

function KeyCombo({ keys, size = 'sm', outline = false, separator = '+' }: { keys: string[]; size?: 'sm' | 'md'; outline?: boolean; separator?: '+' | '/' }) {
  return (
    <>
      {keys.map((key, index) => (
        <span key={index} className="inline-flex items-center">
          {index > 0 && (
            <span className="mx-0.5 text-muted-foreground/50 text-[10px]">{separator}</span>
          )}
          <KbdChip keyLabel={key} size={size} outline={outline} />
        </span>
      ))}
    </>
  )
}

/**
 * ShortcutHint
 *
 * Renders a plain-text label followed by `<kbd>` chips for the key combo.
 * Visible only in 'inline' mode (each shortcut shown next to its action).
 * Hidden in 'bar' mode (bar handles discovery) and 'disabled' mode.
 *
 * The `force` prop bypasses mode checks — used for contextual and corner hints.
 * Hidden on mobile via `hidden lg:inline-flex`.
 */
function ShortcutHint({ keys, label, variant = 'secondary', size = 'sm', className, force = false, separator = '+' }: ShortcutHintProps) {
  const { hintMode } = useKeyboardShortcutsStore()

  if (!force && hintMode !== 'inline') return null

  return (
    <span
      className={cn(
        'hidden lg:inline-flex items-center gap-1.5 select-none',
        className
      )}
    >
      {label && (
        <span className="text-xs text-muted-foreground">{label}</span>
      )}
      <KeyCombo keys={keys} size={size} outline={variant === 'outline'} separator={separator} />
    </span>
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
    <span className={cn('hidden lg:inline-flex items-center gap-0.5 ml-2', className)}>
      <KeyCombo keys={keys} />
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
        'min-w-[16px] h-[16px] px-1',
        'text-[10px] font-bold font-mono leading-none',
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
function WithShortcut({ letter, children, className }: WithShortcutProps) {
  return (
    <div className={cn('relative', className)}>
      {children}
      <ShortcutBadge letter={letter} />
    </div>
  )
}

export { ShortcutHint, InlineShortcut, ShortcutBadge, WithShortcut }
