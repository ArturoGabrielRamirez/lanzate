'use client'

import { Check, ChevronDown, Lock, MapPin } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react'

import { usePosCashShift } from '@/features/cash-registers/hooks/use-pos-cash-shift'
import { Button } from '@/features/global/components/button/button'
import { ShortcutBadge } from '@/features/global/components/keyboard-shortcuts'
import { Typography } from '@/features/global/components/typography/typography/typography'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type { PosBranch } from '@/features/sales/types/pos.types'
import { getQueueOwnerId } from '@/features/sales/utils/get-queue-owner-id'
import { mapBranchToPosBranch } from '@/features/sales/utils/map-branch-to-pos-branch'
import { pickPosBranch, readRememberedPosBranchId, rememberPosBranchId } from '@/features/sales/utils/pos-branch-memory'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerLabel,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'
import { getStoreBranchesAction } from '@/features/stores/actions/get-store-branches.action'

/**
 * POS Branch Selector
 *
 * Which branch the POS sells from (cash registers spec §6.1, R-12):
 * - with an open shift, its branch, and the selector is fixed (the server
 *   rejects a sale from another branch, `CASH_SHIFT_OTHER_BRANCH`);
 * - without one, the branch this person last picked at this store
 *   (localStorage, works offline), checked against the active branches it
 *   loads; else the main one. This part does not depend on the cash
 *   registers flag.
 *
 * It remounts when the POS switches between the blueprint bar and `PosHeader`,
 * so each mount reloads the branches and keeps the branch already selected.
 * The shift may arrive before or after the branches: either way the shift's
 * branch wins (the effect below covers "after"; the refs, "before").
 */
export function PosBranchSelector() {
  const t = useTranslations('store.sales.pos')
  const isMobile = useIsMobile()
  const { selectedStore } = useSelectedStore()
  const { selectedBranch, setSelectedBranch, setIsLoadingBranch } = useSelectedBranch()
  const { shift } = usePosCashShift()
  const shiftBranchId = shift?.branch.id ?? null
  const storeId = selectedStore?.id

  const [branches, setBranches] = useState<PosBranch[]>([])
  const [ownerId, setOwnerId] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [optimisticSelected, setOptimisticSelected] =
    useOptimistic<PosBranch | null>(selectedBranch)
  const [open, setOpen] = useState(false)

  // Read after the branches load (an await later), so they must be the latest values
  const shiftBranchIdRef = useRef(shiftBranchId)
  const selectedBranchIdRef = useRef(selectedBranch?.id ?? null)
  useEffect(() => {
    shiftBranchIdRef.current = shiftBranchId
    selectedBranchIdRef.current = selectedBranch?.id ?? null
  }, [shiftBranchId, selectedBranch?.id])

  useEffect(() => {
    if (!storeId) {
      setBranches([])
      setSelectedBranch(null)
      setIsLoadingBranch(false)
      return
    }

    let cancelled = false
    setIsLoadingBranch(true)

    startTransition(async () => {
      const [result, userId] = await Promise.all([getStoreBranchesAction(storeId), getQueueOwnerId()])
      if (cancelled) return
      setOwnerId(userId)

      if (!result.hasError && result.payload) {
        const mapped = result.payload.map(mapBranchToPosBranch)
        setBranches(mapped)

        const preferred = pickPosBranch({
          branches: mapped,
          shiftBranchId: shiftBranchIdRef.current,
          currentBranchId: selectedBranchIdRef.current,
          rememberedBranchId: readRememberedPosBranchId(userId, storeId),
        })
        if (preferred) setSelectedBranch(preferred)
      } else {
        setBranches([])
      }

      setIsLoadingBranch(false)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId])

  // The shift arrived (or changed) after the branches loaded: pin its branch
  useEffect(() => {
    if (!shiftBranchId) return
    const shiftBranch = branches.find((b) => b.id === shiftBranchId)
    if (shiftBranch && shiftBranch.id !== selectedBranch?.id) setSelectedBranch(shiftBranch)
  }, [shiftBranchId, branches, selectedBranch?.id, setSelectedBranch])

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

  if (isPending && branches.length === 0) {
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
