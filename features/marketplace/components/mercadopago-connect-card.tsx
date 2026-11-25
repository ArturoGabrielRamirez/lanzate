'use client'

import { ExternalLink, Info, Link2, Link2Off, RefreshCw } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState, useTransition } from 'react'
import { SiMercadopago } from 'react-icons/si'
import { toast } from 'sonner'

import { Badge } from '@/features/global/components/badge/badge'
import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card'
import { Button } from '@/features/global/components/button/button'
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/features/global/components/tooltip/tooltip'
import { disconnectMercadoPagoAction } from '@/features/marketplace/actions/disconnect-mercadopago.action'
import { getMercadoPagoConnectionStatusAction } from '@/features/marketplace/actions/get-mercadopago-connection-status.action'
import { initiateMercadoPagoConnectAction } from '@/features/marketplace/actions/initiate-mercadopago-connect.action'
import { MARKETPLACE_COMMISSION_BY_PLAN } from '@/features/marketplace/constants/commission.constants'
import { MP_CONNECTION_BADGE_VARIANTS } from '@/features/marketplace/constants/mp-connection.constants'
import type { MercadoPagoConnectCardProps } from '@/features/marketplace/types/components'
import { buttonVariants } from '@/features/shadcn/components/ui/button'
import { cn } from '@/features/shadcn/utils/cn'



export function MercadoPagoConnectCard({ storeId, initialStatus, accountType, subdomain, locale }: MercadoPagoConnectCardProps) {
  const t = useTranslations('store.settings.payments.mercadopagoConnect')
  const [status, setStatus] = useState(initialStatus)
  const [isConnecting, startConnecting] = useTransition()
  const [isDisconnecting, startDisconnecting] = useTransition()
  const [isRefreshing, startRefreshing] = useTransition()
  const [isDisconnectOpen, setIsDisconnectOpen] = useState(false)
  const searchParams = useSearchParams()
  const didShowCallbackToast = useRef(false)

  // One-shot toast for the MercadoPago OAuth callback redirect
  // (?mp_connected=1 / ?mp_error=...) — guarded by a ref since the search
  // params stay in the URL across re-renders until the user navigates away.
  useEffect(() => {
    if (didShowCallbackToast.current) return
    if (searchParams.get('mp_connected')) {
      didShowCallbackToast.current = true
      toast.success(t('status.CONNECTED'))
    } else if (searchParams.get('mp_error')) {
      didShowCallbackToast.current = true
      toast.error(t('connectError'))
    }
  }, [searchParams, t])

  function handleConnect() {
    startConnecting(async () => {
      const result = await initiateMercadoPagoConnectAction(storeId)
      if (result.hasError || !result.payload) {
        toast.error(t('connectError'))
        return
      }
      window.location.href = result.payload.authorizationUrl
    })
  }

  function handleDisconnect() {
    startDisconnecting(async () => {
      const result = await disconnectMercadoPagoAction(storeId)
      setIsDisconnectOpen(false)
      if (result.hasError) {
        toast.error(t('disconnectError'))
        return
      }
      setStatus({
        status: 'DISCONNECTED',
        mpSellerUserId: null,
        verificationStatus: null,
        connectedAt: null,
        tokenExpiresAt: null,
      })
      toast.success(t('disconnectSuccess'))
    })
  }

  function handleRefresh() {
    startRefreshing(async () => {
      const result = await getMercadoPagoConnectionStatusAction(storeId)
      if (result.hasError || !result.payload) {
        toast.error(t('refreshError'))
        return
      }
      setStatus(result.payload)
    })
  }

  const isBusy = isConnecting || isDisconnecting || isRefreshing

  return (
    <BaseCard variant="default" rounded="md" grainy>
      <BaseCardHeader
        title={t('title')}
        description={t('description')}
        icon={
  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#009EE3]">
    <SiMercadopago className="size-7 text-white" />
  </div>
}
        action={
          status.status === 'CONNECTED' ? (
            <Badge className="bg-[#009EE3] text-white hover:bg-[#0085c3] border-transparent">
              {t(`status.${status.status}`)}
            </Badge>
          ) : (
            <Badge variant={MP_CONNECTION_BADGE_VARIANTS[status.status]}>
              {t(`status.${status.status}`)}
            </Badge>
          )
        }
      />
      <BaseCardContent className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          {t(`statusDescription.${status.status}`)}
        </p>

        {status.status === 'CONNECTED' && (
          <div className="flex flex-col gap-1 text-sm">
            {status.mpSellerUserId && (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">{t('sellerIdLabel')}</span>
                <span className="font-medium">{status.mpSellerUserId}</span>
              </div>
            )}
            {status.verificationStatus && (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">{t('verificationLabel')}</span>
                <span className="font-medium">
                  {(['active', 'not_yet', 'deactivated'] as const).includes(status.verificationStatus as 'active' | 'not_yet' | 'deactivated')
                    ? t(`verificationStatus.${status.verificationStatus as 'active' | 'not_yet' | 'deactivated'}`)
                    : status.verificationStatus}
                </span>
              </div>
            )}
            {status.connectedAt && (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">{t('connectedAtLabel')}</span>
                <span className="font-medium">{status.connectedAt.toLocaleDateString()}</span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="flex items-center gap-1 text-muted-foreground">
                {t('commissionLabel')}
                {MARKETPLACE_COMMISSION_BY_PLAN[accountType] > 0 && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info className="size-3 opacity-60 cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-60 text-center text-xs">
                        {t('commissionTooltip')}
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </span>
              <span className="font-medium">
                {MARKETPLACE_COMMISSION_BY_PLAN[accountType] > 0
                  ? `${(MARKETPLACE_COMMISSION_BY_PLAN[accountType] * 100).toFixed(0)}%`
                  : t('commissionNoFee')}
              </span>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          {status.status === 'CONNECTED' ? (
            <>
              <Link
                href={`/${locale}/stores/${subdomain}/settings/payments/mp-account`}
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'gap-1.5')}
              >
                <ExternalLink className="size-4" />
                {t('viewAccountButton')}
              </Link>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                isLoading={isRefreshing}
                disabled={isBusy}
              >
                <RefreshCw className="size-4" />
                {t('refreshButton')}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setIsDisconnectOpen(true)}
                isLoading={isDisconnecting}
                disabled={isBusy}
              >
                <Link2Off className="size-4" />
                {t('disconnectButton')}
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={handleConnect} isLoading={isConnecting} disabled={isBusy}>
              <Link2 className="size-4" />
              {status.status === 'NEEDS_REAUTH' ? t('reconnectButton') : t('connectButton')}
            </Button>
          )}
        </div>
      </BaseCardContent>

      <ConfirmDialog
        open={isDisconnectOpen}
        onOpenChange={setIsDisconnectOpen}
        title={t('disconnectConfirmTitle')}
        description={t('disconnectConfirmDescription')}
        confirmLabel={t('disconnectConfirmAction')}
        variant="destructive"
        isPending={isDisconnecting}
        onConfirm={handleDisconnect}
      />
    </BaseCard>
  )
}
