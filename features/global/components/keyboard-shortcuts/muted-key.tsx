'use client'

import type { MutedKeyProps, MutedKeyGroupProps } from '@/features/global/types/keyboard-shortcuts.types'

function MutedKey({ label }: MutedKeyProps) {
  return (
    <kbd className="inline-flex items-center justify-center rounded font-mono text-[10px] h-4 px-1 border border-border/30 bg-transparent text-muted-foreground/50 select-none leading-none">
      {label}
    </kbd>
  )
}

function MutedKeyGroup({ keys, separator = '+' }: MutedKeyGroupProps) {
  return (
    <span className="inline-flex items-center">
      {keys.map((key, i) => (
        <span key={i} className="inline-flex items-center">
          {i > 0 && (
            <span className="mx-0.5 text-muted-foreground/30 text-[9px] select-none">{separator}</span>
          )}
          <MutedKey label={key} />
        </span>
      ))}
    </span>
  )
}

export { MutedKey, MutedKeyGroup }
