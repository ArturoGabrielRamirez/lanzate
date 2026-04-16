'use client'

import { Check, ChevronDown, MapPin } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useOptimistic, useState, useTransition } from 'react'

import { Button } from '@/features/global/components/button/button'
import { ShortcutBadge } from '@/features/global/components/keyboard-shortcuts'
import { Typography } from '@/features/global/components/typography/typography/typography'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type { PosBranch } from '@/features/sales/types/pos.types'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerLabel,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'
import { getStoreBranchesAction } from '@/features/stores/actions/get-store-branches.action'

function mapBranchToPosBranch(branch: {
  id: string
  name: string
  isMain: boolean
}): PosBranch {
  return { id: branch.id, name: branch.name, isMain: branch.isMain }
}

export function PosBranchSelector() {
  const t = useTranslations('store.sales.pos')
  const { selectedStore } = useSelectedStore()
  const { selectedBranch, setSelectedBranch, setIsLoadingBranch } = useSelectedBranch()

  const [branches, setBranches] = useState<PosBranch[]>([])
  const [isPending, startTransition] = useTransition()
  const [optimisticSelected, setOptimisticSelected] =
    useOptimistic<PosBranch | null>(selectedBranch)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!selectedStore?.id) {
      setBranches([])
      setSelectedBranch(null)
      setIsLoadingBranch(false)
      return
    }

    setIsLoadingBranch(true)

    startTransition(async () => {
      const result = await getStoreBranchesAction(selectedStore.id)

      if (!result.hasError && result.payload) {
        const mapped = result.payload.map(mapBranchToPosBranch)
        setBranches(mapped)

        const preferred = mapped.find((b) => b.isMain) ?? mapped[0] ?? null
        if (preferred) setSelectedBranch(preferred)
      } else {
        setBranches([])
      }

      setIsLoadingBranch(false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStore?.id])

  useEffect(() => {
    const handler = () => setOpen(true)
    document.addEventListener('shortcuts:pos:openBranch', handler)
    return () => document.removeEventListener('shortcuts:pos:openBranch', handler)
  }, [])

  if (!selectedStore?.id) {
    return null
  }

  if (isPending && branches.length === 0) {
    return (
      <div className="flex items-center gap-2 px-2 py-1.5">
        <Skeleton className="w-6 h-6 rounded-md bg-zinc-800" />
        <Skeleton className="hidden sm:block h-3.5 w-24 rounded bg-zinc-800" />
      </div>
    )
  }

  const displayBranch = optimisticSelected ?? selectedBranch

  return (
    <DropDrawer open={open} onOpenChange={setOpen}>
      <div className="relative">
        <DropDrawerTrigger asChild>
          <Button size="lg" className="px-2">
            <MapPin />
            <span className="hidden sm:block max-w-30 truncate">
              {displayBranch?.name ?? t('selectBranch')}
            </span>
            <ChevronDown className="hidden sm:block shrink-0" />
          </Button>
        </DropDrawerTrigger>
        <ShortcutBadge letter="W" />
      </div>

      <DropDrawerContent>
        <DropDrawerLabel>
          <Typography variant='muted'>
            {t('changeBranch')}
          </Typography>
        </DropDrawerLabel>
        {branches.map((branch) => {
          const isSelected = branch.id === displayBranch?.id
          return (
            <DropDrawerItem
              key={branch.id}
              onClick={() => {
                startTransition(() => {
                  setOptimisticSelected(branch)
                  setSelectedBranch(branch)
                })
              }}
              icon={isSelected ? <Check className="w-4 h-4 text-primary" /> : undefined}
            >
              <span className="text-sm">
                {branch.name}
                {branch.isMain ? ` (${t('mainBranch')})` : ''}
              </span>
            </DropDrawerItem>
          )
        })}
      </DropDrawerContent>
    </DropDrawer>
  )
}
