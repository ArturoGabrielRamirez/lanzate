'use client'

import { Cloud, CloudOff, Download, Wifi, WifiOff, X } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { AUTH_LOGIN_ROUTE } from '@/features/auth/constants/routes'
import { Button } from '@/features/global/components/button/button'
import { EmptyState } from '@/features/global/components/empty-state/empty-state'
import { Item } from '@/features/global/components/item/item'
import { ListBanner } from '@/features/global/components/list-banner/list-banner'
import {
  SheetDrawer,
  SheetDrawerContent,
  SheetDrawerDescription,
  SheetDrawerHeader,
  SheetDrawerTitle,
} from '@/features/global/components/sheet-drawer/sheet-drawer'
import { Spinner } from '@/features/global/components/spinner/spinner'
import { Text } from '@/features/global/components/typography/text/text'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { formatTimeAgo } from '@/features/global/utils/date-formatting'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { InstallAppButton } from '@/features/offline/components/install-app-button'
import { IosInstallInstructionsDialog } from '@/features/offline/components/ios-install-instructions-dialog'
import {
  OFFLINE_REFRESH_DONE_EVENT,
  OFFLINE_REFRESH_REQUEST_EVENT,
} from '@/features/offline/constants/offline.constants'
import { useOfflineQueue } from '@/features/offline/hooks/use-offline-queue'
import { useOfflineReadiness } from '@/features/offline/hooks/use-offline-readiness'
import { useOfflineStatus } from '@/features/offline/hooks/use-offline-status'
import type { OfflineRecentSyncedItem } from '@/features/offline/types/offline-storage.types'
import { PosOfflineQueueList } from '@/features/sales/components/pos-offline-queue-list'
import { Link } from '@/i18n/navigation'

/** Safety net for the "Actualizar" spinner: the preload answers with the done event, but it may be skipped. */
const REFRESH_SPINNER_MAX_MS = 60_000

interface OfflineStatusPanelProps {
  open: boolean
  onClose: () => void
}

/**
 * OfflineStatusPanel
 *
 * Side sheet of the global indicator (spec 7.2), from top to bottom: connection and "ready to work without a
 * connection"; pending items (the same list the POS shows); rejected ones with their reason; what went up lately
 * (with a link to the order); the saved data with "Actualizar" and "Instalar la app". The line "N of another
 * user waiting" explains the number that is not in the lists.
 */
export function OfflineStatusPanel({ open, onClose }: OfflineStatusPanelProps) {
  const t = useTranslations('offline.status')
  const tSaved = useTranslations('offline.saved')
  const locale = useLocale()
  const isMobile = useIsMobile()
  const status = useOfflineStatus()
  const { queue, needsLogin, recentSynced } = useOfflineQueue()
  const readiness = useOfflineReadiness(open, status.connectivity === 'online')
  const [iosInstructionsOpen, setIosInstructionsOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    if (!refreshing) return

    const stop = () => setRefreshing(false)
    const timer = setTimeout(stop, REFRESH_SPINNER_MAX_MS)
    window.addEventListener(OFFLINE_REFRESH_DONE_EVENT, stop)

    return () => {
      clearTimeout(timer)
      window.removeEventListener(OFFLINE_REFRESH_DONE_EVENT, stop)
    }
  }, [refreshing])

  const operations = queue.cashShiftOperations ?? []
  const pendingQueue = {
    ...queue,
    orders: queue.orders.filter((order) => order.metadata.status !== 'requires_review'),
    cashShiftOperations: operations.filter((operation) => operation.metadata.status !== 'requires_review'),
  }
  const rejectedQueue = {
    ...queue,
    orders: queue.orders.filter((order) => order.metadata.status === 'requires_review'),
    cashShiftOperations: operations.filter((operation) => operation.metadata.status === 'requires_review'),
  }
  const isSyncing = [...queue.orders, ...operations].some((item) => item.metadata.status === 'syncing')
  const connected = status.connectivity === 'online'
  const hasNothing = status.pendingCount + status.rejectedCount === 0 && recentSynced.length === 0

  const connectionLabel =
    status.connectivity === 'online'
      ? t('connectionOnline')
      : status.connectivity === 'unreachable'
        ? t('connectionUnreachable')
        : t('connectionOffline')

  const readinessLabel =
    readiness.state === 'ready'
      ? t('ready')
      : readiness.state === 'preparing'
        ? t('preparing')
        : readiness.missingStoreNames.length > 0
          ? t('notReadyMissing', { stores: readiness.missingStoreNames.join(', ') })
          : t('notReady')

  const subdomainOf = (storeId: string | null): string | null =>
    readiness.stores.find((store) => store.id === storeId)?.subdomain ?? null

  const describeSynced = (item: OfflineRecentSyncedItem): string => {
    if (item.kind === 'sale') {
      return t('syncedSale', { number: item.saleNumber ?? 0 })
    }
    if (item.operationKind === 'open') return t('syncedOpen')
    if (item.operationKind === 'close') return t('syncedClose', { amount: formatCurrency(item.total ?? 0) })

    return t(item.operationKind === 'income' ? 'syncedIncome' : 'syncedExpense', { amount: formatCurrency(item.total ?? 0) })
  }

  const requestRefresh = () => {
    setRefreshing(true)
    window.dispatchEvent(new Event(OFFLINE_REFRESH_REQUEST_EVENT))
  }

  return (
    <>
      <SheetDrawer open={open} onOpenChange={(value) => { if (!value) onClose() }}>
        <SheetDrawerContent side="right" hideCloseButton className={isMobile ? undefined : 'w-96 p-0 flex flex-col'}>
          <SheetDrawerHeader className={isMobile ? undefined : 'sr-only'}>
            <SheetDrawerTitle>{t('panelTitle')}</SheetDrawerTitle>
            <SheetDrawerDescription>{t('panelDescription')}</SheetDrawerDescription>
            {isMobile && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={onClose}
                tooltip={t('close')}
                aria-label={t('close')}
                className="absolute right-3 top-3"
              >
                <X size={14} />
              </Button>
            )}
          </SheetDrawerHeader>
          <div className={isMobile ? 'flex flex-col max-h-[80dvh]' : 'flex flex-col flex-1 min-h-0'}>
            {!isMobile && (
              <div className="flex items-center justify-between px-4 py-3 border-b border-border/40">
                <span className="text-sm font-semibold">{t('panelTitle')}</span>
                <Button type="button" variant="ghost" size="icon-sm" onClick={onClose} tooltip={t('close')} aria-label={t('close')}>
                  <X size={14} />
                </Button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-4">
              {needsLogin && (
                <ListBanner
                  variant="destructive"
                  // With the session expired the device no longer knows whose items are waiting (no cookie): they are counted here
                  // as what signing in again will upload, instead of as "from another user" (branch-plan row 23)
                  message={t('needsLogin', { count: status.pendingCount + status.rejectedCount + status.otherOwnerCount })}
                  action={{ label: t('signIn'), href: AUTH_LOGIN_ROUTE }}
                />
              )}

              {/* 1. Connection and readiness */}
              <Item
                rounded="none"
                iconRounded="none"
                padding="md"
                icon={connected ? <Wifi /> : <WifiOff />}
                iconVariant={connected ? 'success' : 'warning'}
                label={connectionLabel}
                description={readinessLabel}
                descriptionClassName="whitespace-normal overflow-visible"
              />

              {status.otherOwnerCount > 0 && !needsLogin && (
                <Text size="caption" tone="warning">
                  {t('otherOwner', { count: status.otherOwnerCount })}
                </Text>
              )}

              {hasNothing && (
                <EmptyState size="compact" icon={<Cloud />} title={t('emptyQueue')} />
              )}

              {/* 2. Pending */}
              {status.pendingCount > 0 && (
                <section aria-label={t('sectionPending')}>
                  <div className="flex items-center gap-2 pb-1">
                    <Text size="caption" weight="semibold" flush>{t('sectionPending')}</Text>
                    {isSyncing && <Spinner size="sm" label={t('syncing')} />}
                  </div>
                  <PosOfflineQueueList queue={pendingQueue} storeId={null} showIntro={false} showEmpty={false} />
                </section>
              )}

              {/* 3. Rejected */}
              {status.rejectedCount > 0 && (
                <section aria-label={t('sectionRejected')}>
                  <Text size="caption" weight="semibold" tone="destructive" className="pb-1">{t('sectionRejected')}</Text>
                  <PosOfflineQueueList queue={rejectedQueue} storeId={null} showIntro={false} showEmpty={false} />
                </section>
              )}

              {/* 4. Synced */}
              {recentSynced.length > 0 && (
                <section aria-label={t('sectionSynced')}>
                  <Text size="caption" weight="semibold" className="pb-1">{t('sectionSynced')}</Text>
                  {recentSynced.map((item) => {
                    const subdomain = subdomainOf(item.storeId)

                    return (
                      <div key={item.id} className="flex flex-col gap-1 py-2 border-b border-border/40 last:border-0">
                        <div className="flex items-center justify-between gap-2">
                          <Text as="span" size="xs" flush>{describeSynced(item)}</Text>
                          {item.kind === 'sale' && item.total !== null && (
                            <span className="text-sm font-semibold tabular-nums">{formatCurrency(item.total)}</span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <Text as="span" size="2xs" flush>{formatTimeAgo(item.syncedAt, locale)}</Text>
                          {item.kind === 'sale' && item.orderId && subdomain && (
                            <Button variant="link" size="xs" noTooltip asChild>
                              <Link href={`/stores/${subdomain}/orders/${item.orderId}`} onClick={onClose}>
                                {t('viewOrder')}
                              </Link>
                            </Button>
                          )}
                        </div>
                        {item.kind === 'sale' && <Text as="span" size="2xs" flush>{t('reviewOrderHint')}</Text>}
                      </div>
                    )
                  })}
                </section>
              )}

              {/* 5. Saved data and install */}
              <Item
                rounded="none"
                iconRounded="none"
                padding="md"
                icon={readiness.state === 'ready' ? <Cloud /> : <CloudOff />}
                label={tSaved('title')}
                description={
                  readiness.savedAt
                    ? tSaved('updatedAgo', { ago: formatTimeAgo(readiness.savedAt, locale) })
                    : t('noSavedData')
                }
                descriptionClassName="whitespace-normal overflow-visible"
                suffix={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    startIcon={<Download size={14} />}
                    isLoading={refreshing}
                    disabled={!connected}
                    tooltip={connected ? undefined : tSaved('needsConnection')}
                    onClick={requestRefresh}
                  >
                    {refreshing ? t('refreshing') : t('refresh')}
                  </Button>
                }
              />
              <div className="flex">
                <InstallAppButton variant="button" onShowIosInstructions={() => setIosInstructionsOpen(true)} />
              </div>
            </div>
          </div>
        </SheetDrawerContent>
      </SheetDrawer>
      <IosInstallInstructionsDialog open={iosInstructionsOpen} onOpenChange={setIosInstructionsOpen} />
    </>
  )
}
