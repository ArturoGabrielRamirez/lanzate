'use client'

import { Camera, Wifi, WifiOff } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { Badge } from '@/features/global/components/badge/badge'
import { Button } from '@/features/global/components/button/button'
import { Item } from '@/features/global/components/item/item'
import { PopoverDrawer } from '@/features/global/components/popover-drawer/popover-drawer'
import { useConnectivity } from '@/features/offline/hooks/use-connectivity'

const NETWORK = {
  online: { dot: 'success', badge: 'success', key: 'online' },
  unreachable: { dot: 'warning', badge: 'warning', key: 'unreachable' },
  offline: { dot: 'muted', badge: 'muted', key: 'offline' },
} as const

/**
 * PosSystemStatus
 *
 * One icon in the POS context bar for the state of this device, instead of a row of LEDs: the
 * connection (the same source as the global indicator, the browser's network plus the ping to
 * the server, spec 4.10) drives its dot; a click opens the detail with the camera too. The wide
 * bar adds the connection in words (`@container/pos-bar`). The barcode reader is not listed: a
 * USB reader types like a keyboard and the browser cannot tell whether one is plugged in.
 */
export function PosSystemStatus() {
  const t = useTranslations('store.sales.pos')
  const { status: connectivity } = useConnectivity()
  const [hasCamera, setHasCamera] = useState(false)
  const network = NETWORK[connectivity]
  const networkLabel = t(`contextBar.system.${network.key}`)

  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return
    navigator.mediaDevices
      .enumerateDevices()
      .then((devices) => setHasCamera(devices.some((d) => d.kind === 'videoinput')))
      .catch(() => setHasCamera(false))
  }, [])

  const NetworkIcon = connectivity === 'offline' ? WifiOff : Wifi

  return (
    <PopoverDrawer
      title={t('contextBar.system.title')}
      description={t('contextBar.system.description')}
      align="end"
      trigger={
        <Button
          variant="ghost"
          statusDot={network.dot}
          aria-label={t('contextBar.system.trigger', { status: networkLabel })}
        >
          <NetworkIcon />
          <span className="hidden @6xl/pos-bar:inline">{networkLabel}</span>
        </Button>
      }
    >
      <div className="flex flex-col gap-2">
        <Item
          icon={<NetworkIcon />}
          label={t('network')}
          suffix={<Badge size="sm" variant={network.badge}>{networkLabel}</Badge>}
        />
        <Item
          icon={<Camera />}
          label={t('camera')}
          suffix={
            <Badge size="sm" variant={hasCamera ? 'success' : 'muted'}>
              {hasCamera ? t('contextBar.system.cameraFound') : t('contextBar.system.cameraMissing')}
            </Badge>
          }
        />
      </div>
    </PopoverDrawer>
  )
}
