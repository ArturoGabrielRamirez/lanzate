'use client'

import { Check, ChevronDown, Store } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react'

import { Avatar } from '@/features/global/components/avatar/avatar'
import { Button } from '@/features/global/components/button/button'
import { ShortcutBadge } from '@/features/global/components/keyboard-shortcuts'
import { Typography } from '@/features/global/components/typography/typography/typography'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { getPosStoresAction } from '@/features/sales/actions'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type { PosStore } from '@/features/sales/types'
import { getQueueOwnerId } from '@/features/sales/utils/get-queue-owner-id'
import { pickPosStore, readRememberedPosStoreId, rememberPosStoreId } from '@/features/sales/utils/pos-store-memory'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerLabel,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'
import { cn } from '@/features/shadcn/utils/cn'

/**
 * PosStoreSelector
 *
 * Self-contained store selector for the POS header.
 * Fetches the user's stores independently via server action —
 * no props required, no parent needed for data.
 *
 * - useTransition: drives the initial async fetch
 * - useOptimistic: instant visual feedback when switching stores
 */
export function PosStoreSelector() {
  const t = useTranslations('store.sales.pos')
  const isMobile = useIsMobile()
  const { selectedStore, setSelectedStore, setIsLoadingStore } = useSelectedStore()
  const [stores, setStores] = useState<PosStore[]>([])
  const [isPending, startTransition] = useTransition()
  const [optimisticSelected] = useOptimistic<PosStore | null>(selectedStore)
  const [open, setOpen] = useState(false)
  const [ownerId, setOwnerId] = useState<string | null>(null)
  // Read once on mount: the store this screen already had (fullscreen remount)
  const selectedStoreIdRef = useRef(selectedStore?.id ?? null)

  useEffect(() => {
    startTransition(async () => {
      const [result, userId] = await Promise.all([getPosStoresAction(), getQueueOwnerId()])
      setOwnerId(userId)

      if (!result.hasError && result.payload) {
        setStores(result.payload)

        const preferred = pickPosStore({
          stores: result.payload,
          currentStoreId: selectedStoreIdRef.current,
          rememberedStoreId: readRememberedPosStoreId(userId),
        })
        if (preferred) setSelectedStore(preferred)
      }

      setIsLoadingStore(false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Remember every store the POS ends up in (picked here, or confirmed after
  // the "vaciar carrito" dialog), so the next visit opens on it
  useEffect(() => {
    if (selectedStore) rememberPosStoreId(ownerId, selectedStore.id)
  }, [ownerId, selectedStore])

  useEffect(() => {
    const handler = () => setOpen(true)
    document.addEventListener('shortcuts:pos:openStore', handler)
    return () => document.removeEventListener('shortcuts:pos:openStore', handler)
  }, [])

  const handleStoreChange = (store: PosStore) => {
    document.dispatchEvent(new CustomEvent('pos:requestStoreChange', { detail: store }))
    setOpen(false)
  }

  if (isPending && stores.length === 0) {
    return (
      <div className="flex items-center gap-2 px-2 py-1.5">
        <Skeleton className="w-6 h-6 rounded-md bg-zinc-800" />
        <Skeleton className="hidden sm:block h-3.5 w-24 rounded bg-zinc-800" />
      </div>
    )
  }

  if (!isPending && stores.length === 0) {
    return (
      <Link
        href="/stores/new"
        className={cn(
          'flex items-center gap-2 rounded-lg px-2 py-1.5',
          'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors text-sm',
        )}
      >
        <Store />
        <span className="hidden sm:block">{t('createStore')}</span>
      </Link>
    )
  }

  const displayStore = optimisticSelected ?? selectedStore

  return (
    <DropDrawer open={open} onOpenChange={setOpen}>
      <div className="relative">
        <DropDrawerTrigger asChild>
          <Button size="sm" className='px-1.5'>
            <Avatar
              shape="square"
              fallback={displayStore?.name.charAt(0) ?? '?'}
              src={displayStore?.logoUrl ?? undefined}
              alt={displayStore?.name ?? ''}
              className='size-6! min-w-[initial] min-h-[initial] rounded-none'
              tooltip={displayStore?.name ?? ''}
            />
            <span className="hidden sm:block max-w-30 truncate">
              {displayStore?.name}
            </span>
            <ChevronDown className="hidden sm:block shrink-0" />
          </Button>
        </DropDrawerTrigger>
        <ShortcutBadge letter="Q" />
      </div>

      {/* Phone: the sheet's title and description. Desktop: the small eyebrow label of the menu */}
      <DropDrawerContent title={t('changeStore')} description={t('changeStoreHelp')}>
        {!isMobile && (
          <DropDrawerLabel>
            <Typography variant='eyebrow'>{t('changeStore')}</Typography>
          </DropDrawerLabel>
        )}
        {stores.map((store) => {
          const isSelected = store.id === displayStore?.id
          return (
            <DropDrawerItem
              key={store.id}
              onClick={() => handleStoreChange(store)}
              icon={isSelected ? <Check className="w-4 h-4 text-primary" /> : undefined}
            >
              <div className="flex items-center gap-2.5">
                <Avatar
                  size="sm"
                  shape="square"
                  fallback={store.name.charAt(0)}
                  src={store.logoUrl ?? undefined}
                  alt={store.name}
                />
                <span className="text-sm">{store.name}</span>
              </div>
            </DropDrawerItem>
          )
        })}
      </DropDrawerContent>
    </DropDrawer>
  )
}
