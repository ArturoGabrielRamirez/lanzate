'use client'

import { PauseCircle, Percent, UserRound, X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import type { PosToolbarProps } from '@/features/sales/types'
import { cn } from '@/features/shadcn/utils/cn'

const TOOLBAR_ACTIONS = [
  { id: 'customer', icon: UserRound, destructive: false },
  { id: 'discount', icon: Percent, destructive: false },
  { id: 'hold', icon: PauseCircle, destructive: false },
  { id: 'void', icon: X, destructive: true },
] as const

export function PosToolbar({ onAction }: PosToolbarProps) {
  const t = useTranslations('sales.pos.toolbar')
  return (
    <div className="grid grid-cols-2 lg:flex lg:items-center gap-1 shrink-0">
      {TOOLBAR_ACTIONS.map(({ id, icon: Icon, destructive }) => (
        <Button
          key={id}
          disabled={id !== 'void'}
          tooltip={id !== 'void' ? 'Proximamente' : undefined}
          variant={destructive ? "destructive" : "secondary"}
          size="lg"
          onClick={() => onAction(id)}
          startIcon={<Icon className="w-3.5 h-3.5" />}
          className={cn(
            'shrink-0 text-xs font-medium text-zinc-500 hover:bg-zinc-800',
            destructive
              ? 'hover:text-red-400 hover:bg-red-500/10'
              : 'hover:text-zinc-200',
          )}
        >
          {t(id)}
        </Button>
      ))}
    </div>
  )
}
