'use client'

import { Check, ChevronDown, Lock, Store } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

import { Avatar } from '@/features/global/components/avatar/avatar'
import { Button } from '@/features/global/components/button/button'
import { ShortcutBadge } from '@/features/global/components/keyboard-shortcuts'
import { Text } from '@/features/global/components/typography/text/text'
import { Typography } from '@/features/global/components/typography/typography/typography'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { usePosBranchChoice } from '@/features/sales/hooks/use-pos-branch-choice'
import { usePosStoreChoice } from '@/features/sales/hooks/use-pos-store-choice'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerLabel,
  DropDrawerSeparator,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'

/**
 * PosContextSelector
 *
 * Where the POS sells from, in one button of the context bar: the store's logo and, as the bar
 * gets wider (container queries on `@container/pos-bar`), the store's name and the branch's. One
 * menu holds both lists. Q opens it; W opens it too, except while an open shift fixes the branch
 * (the branch shows there with a lock and why). The store and branch logic lives in
 * `usePosStoreChoice` and `usePosBranchChoice`: this is only the view.
 */
export function PosContextSelector() {
  const t = useTranslations('store.sales.pos')
  const isMobile = useIsMobile()
  const storeChoice = usePosStoreChoice()
  const branchChoice = usePosBranchChoice()
  const [open, setOpen] = useState(false)

  const isLocked = !!branchChoice.lockedBy
  const isLockedRef = useRef(isLocked)
  useEffect(() => {
    isLockedRef.current = isLocked
  }, [isLocked])

  useEffect(() => {
    const openMenu = () => setOpen(true)
    // The W shortcut does nothing while the shift pins the branch
    const openForBranch = () => { if (!isLockedRef.current) setOpen(true) }
    document.addEventListener('shortcuts:pos:openStore', openMenu)
    document.addEventListener('shortcuts:pos:openBranch', openForBranch)
    return () => {
      document.removeEventListener('shortcuts:pos:openStore', openMenu)
      document.removeEventListener('shortcuts:pos:openBranch', openForBranch)
    }
  }, [])

  if (storeChoice.status === 'empty') return null

  if (storeChoice.status === 'none') {
    return (
      <Button asChild variant="ghost" startIcon={<Store />}>
        <Link href="/stores/new">{t('createStore')}</Link>
      </Button>
    )
  }

  if (storeChoice.status === 'loading' || branchChoice.status === 'loading') {
    return <Skeleton className="h-8 w-8 @2xl/pos-bar:w-40" aria-hidden />
  }

  const store = storeChoice.current
  const branch = branchChoice.current
  const branchName = branch?.name ?? branchChoice.lockedBy?.branchName ?? t('contextBar.noBranch')

  const groupHeading = (text: string) =>
    isMobile
      ? <Typography variant="eyebrow" className="px-4 pt-2">{text}</Typography>
      : <DropDrawerLabel><Typography variant="eyebrow">{text}</Typography></DropDrawerLabel>

  return (
    <DropDrawer open={open} onOpenChange={setOpen}>
      <div className="relative min-w-0">
        <DropDrawerTrigger asChild>
          <Button
            variant="outline"
            aria-label={t('contextBar.selectorLabel', { store: store?.name ?? '', branch: branchName })}
            endIcon={<ChevronDown />}
            className="max-w-full"
          >
            <Avatar
              size="xs"
              shape="square"
              fallback={store?.name.charAt(0) ?? '?'}
              src={store?.logoUrl ?? undefined}
              alt=""
            />
            {/* Medium bar: the store over the branch. Wide bar: both on one line. Narrow: only the logo */}
            <span className="hidden min-w-0 flex-col items-start @2xl/pos-bar:flex @6xl/pos-bar:flex-row @6xl/pos-bar:items-center @6xl/pos-bar:gap-1">
              <Text as="span" size="sm" truncate>{store?.name}</Text>
              <Text as="span" size="caption" truncate>
                <span className="hidden @6xl/pos-bar:inline">· </span>{branchName}
              </Text>
            </span>
          </Button>
        </DropDrawerTrigger>
        <ShortcutBadge letter="Q" />
      </div>

      <DropDrawerContent title={t('contextBar.menuTitle')} description={t('contextBar.menuDescription')}>
        <DropDrawerGroup aria-label={t('changeStore')}>
          {groupHeading(t('changeStore'))}
          {storeChoice.stores.map((option) => (
            <DropDrawerItem
              key={option.id}
              onClick={() => {
                storeChoice.choose(option)
                setOpen(false)
              }}
              icon={option.id === store?.id ? <Check className="text-primary" /> : undefined}
            >
              <Avatar size="xs" shape="square" fallback={option.name.charAt(0)} src={option.logoUrl ?? undefined} alt="" />
              <Text as="span" size="sm">{option.name}</Text>
            </DropDrawerItem>
          ))}
        </DropDrawerGroup>

        {branchChoice.status === 'ready' && (
          <>
            <DropDrawerSeparator />
            <DropDrawerGroup aria-label={t('changeBranch')}>
              {groupHeading(t('changeBranch'))}
              {branchChoice.lockedBy ? (
                <DropDrawerItem disabled icon={<Lock />}>
                  <span className="flex flex-col">
                    <Text as="span" size="sm">{branchName}</Text>
                    <Text as="span" size="caption">{t('branchLockedByShift', { register: branchChoice.lockedBy.register })}</Text>
                  </span>
                </DropDrawerItem>
              ) : (
                branchChoice.branches.map((option) => (
                  <DropDrawerItem
                    key={option.id}
                    onClick={() => {
                      branchChoice.choose(option)
                      setOpen(false)
                    }}
                    icon={option.id === branch?.id ? <Check className="text-primary" /> : undefined}
                  >
                    <Text as="span" size="sm">
                      {option.name}
                      {option.isMain ? ` (${t('mainBranch')})` : ''}
                    </Text>
                  </DropDrawerItem>
                ))
              )}
            </DropDrawerGroup>
          </>
        )}
      </DropDrawerContent>
    </DropDrawer>
  )
}
