'use client'

import { PauseCircle, Percent, UserRound, X } from 'lucide-react'

import { Button } from '@/features/global/components/button/button'
import { cn } from '@/features/shadcn/utils/cn'

const TOOLBAR_ACTIONS = [
  { id: 'customer', label: 'Cliente', icon: UserRound, destructive: false },
  { id: 'discount', label: 'Descuento', icon: Percent, destructive: false },
  { id: 'hold', label: 'En espera', icon: PauseCircle, destructive: false },
  { id: 'void', label: 'Anular', icon: X, destructive: true },
] as const

interface PosToolbarProps {
  onAction: (actionId: string) => void
}

export function PosToolbar({ onAction }: PosToolbarProps) {
  return (
    <div className="flex items-center gap-1 px-3 py-1.5 overflow-x-auto scrollbar-none border-b border-zinc-800/60 shrink-0">
      {TOOLBAR_ACTIONS.map(({ id, label, icon: Icon, destructive }) => (
        <Button
          key={id}
          variant="ghost"
          size="sm"
          onClick={() => onAction(id)}
          startIcon={<Icon className="w-3.5 h-3.5" />}
          className={cn(
            'shrink-0 text-xs font-medium text-zinc-500 hover:bg-zinc-800',
            destructive
              ? 'hover:text-red-400 hover:bg-red-500/10'
              : 'hover:text-zinc-200',
          )}
        >
          {label}
        </Button>
      ))}
    </div>
  )
}
