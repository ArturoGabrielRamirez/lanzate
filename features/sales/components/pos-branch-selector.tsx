'use client'

import { Check, ChevronDown, Lock, MapPin } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react'

import { usePosCashShift } from '@/features/cash-registers/hooks/use-pos-cash-shift'
import { Button } from '@/features/global/components/button/button'
import { ShortcutBadge } from '@/features/global/components/keyboard-shortcuts'
import { Typography } from '@/features/global/components/typography/typography/typography'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { usePosStartup } from '@/features/sales/hooks/use-pos-startup'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type { PosBranch } from '@/features/sales/types/pos.types'
import { rememberPosBranchId } from '@/features/sales/utils/pos-branch-memory'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerLabel,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'

/**
 * POS Branch Selector
 *
 * Which branch the POS sells from (cash registers spec §6.1, R-12):
 * - with an open shift, its branch, and the selector is fixed (the server
 *   rejects a sale from another branch, `CASH_SHIFT_OTHER_BRANCH`);
 * - without one, the branch this person last picked at this store
 *   (localStorage, works offline), else the main one. This part does not
 *   depend on the cash registers flag.
 *
 * A view of the POS startup: the branches come from `PosStartupProvider` and the choice
 * (shift's branch, remembered, main) is made once by `usePosSelectionSync`, so remounting
 * this selector (blueprint bar <-> `PosHeader`) asks for nothing and keeps the branch
 * already selected. It only records what the person picks.
 */
export function PosBranchSelector() {
  const t = useTranslations('store.sales.pos')
  const isMobile = useIsMobile()
  const { selectedStore } = useSelectedStore()
  const { selectedBranch, setSelectedBranch } = useSelectedBranch()
  const { shift } = usePosCashShift()
  const { storeData, ownerId } = usePosStartup()
  const shiftBranchId = shift?.branch.id ?? null
  const storeId = selectedStore?.id

  // The list of another store (one render, before the provider switches) is never shown
  const dataOfStore = storeData && storeData.storeId === storeId ? storeData : null
  const branches = dataOfStore?.branches ?? []
  const isLoadingBranches = !dataOfStore || dataOfStore.status === 'loading'
  const [, startTransition] = useTransition()
  const [optimisticSelected, setOptimisticSelected] =
    useOptimistic<PosBranch | null>(selectedBranch)
  const [open, setOpen] = useState(false)

  const isLockedByShift = !!shift && branches.some((b) => b.id === shiftBranchId)
  const isLockedRef = useRef(isLockedByShift)
  useEffect(() => {
    isLockedRef.current = isLockedByShift
    if (isLockedByShift) setOpen(false)
  }, [isLockedByShift])

  useEffect(() => {
    // The W shortcut does nothing while the shift pins the branch
    const handler = () => { if (!isLockedRef.current) setOpen(true) }
    document.addEventListener('shortcuts:pos:openBranch', handler)
    return () => document.removeEventListener('shortcuts:pos:openBranch', handler)
  }, [])

  if (!selectedStore?.id) {
    return null
  }

  if (isLoadingBranches && branches.length === 0) {
    return (
      <div className="flex items-center gap-2 px-2 py-1.5">
        <Skeleton className="w-6 h-6 rounded-md bg-zinc-800" />
        <Skeleton className="hidden sm:block h-3.5 w-24 rounded bg-zinc-800" />
      </div>
    )
  }

  const displayBranch = optimisticSelected ?? selectedBranch

  if (isLockedByShift && shift) {
    return (
      <Button
        size="sm"
        className="px-2"
        disabled
        tooltip={t('branchLockedByShift', { register: shift.register.name })}
      >
        <MapPin />
        <span className="hidden sm:block max-w-30 truncate">
          {displayBranch?.name ?? shift.branch.name}
        </span>
        <Lock className="hidden sm:block shrink-0" />
      </Button>
    )
  }

  return (
    <DropDrawer open={open} onOpenChange={setOpen}>
      <div className="relative">
        <DropDrawerTrigger asChild>
          <Button size="sm" className="px-2">
            <MapPin />
            <span className="hidden sm:block max-w-30 truncate">
              {displayBranch?.name ?? t('selectBranch')}
            </span>
            <ChevronDown className="hidden sm:block shrink-0" />
          </Button>
        </DropDrawerTrigger>
        <ShortcutBadge letter="W" />
      </div>

      {/* Phone: the sheet's title and description. Desktop: the small eyebrow label of the menu */}
      <DropDrawerContent title={t('changeBranch')} description={t('changeBranchHelp')}>
        {!isMobile && (
          <DropDrawerLabel>
            <Typography variant='eyebrow'>{t('changeBranch')}</Typography>
          </DropDrawerLabel>
        )}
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
                if (storeId) rememberPosBranchId(ownerId, storeId, branch.id)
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
