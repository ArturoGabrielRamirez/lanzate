'use client'

import { Camera, Usb, Wifi } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { useConnectivity } from '@/features/offline/hooks/use-connectivity'
import type { ConnectionStatus } from '@/features/sales/types/pos.types'
import { cn } from '@/features/shadcn/utils/cn'

function LedDot({ status }: { status: ConnectionStatus }) {
  return (
    <span
      className={cn(
        'block w-1.5 h-1.5 rounded-full transition-colors',
        status === 'connected' && 'bg-green-500',
        status === 'warning' && 'bg-amber-400',
        status === 'disconnected' && 'bg-zinc-700',
      )}
    />
  )
}

interface IndicatorProps {
  icon: React.ReactNode
  status: ConnectionStatus
  label: string
}

function Indicator({ icon, status, label }: IndicatorProps) {
  return (
    <div
      className="flex flex-col items-center gap-0.5"
      title={label}
      aria-label={`${label}: ${status}`}
    >
      <span
        className={cn(
          'transition-colors',
          status === 'connected' && 'text-zinc-400',
          status === 'warning' && 'text-amber-400',
          status === 'disconnected' && 'text-zinc-700',
        )}
      >
        {icon}
      </span>
      <LedDot status={status} />
    </div>
  )
}

export function PosHeaderIndicators() {
  const t = useTranslations('store.sales.pos')
  // Same source as the global indicator: the browser's network plus the ping to the server (spec 4.10)
  const { status: connectivity } = useConnectivity()
  const networkStatus: ConnectionStatus =
    connectivity === 'online' ? 'connected' : connectivity === 'unreachable' ? 'warning' : 'disconnected'
  const [cameraStatus, setCameraStatus] = useState<ConnectionStatus>('disconnected')
  // USB HID detection is not available without WebUSB API permissions.
  // Show 'warning' (amber) as an ambient state — scanner present but not verified.
  const [usbStatus] = useState<ConnectionStatus>('warning')

  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return
    navigator.mediaDevices
      .enumerateDevices()
      .then((devices) => {
        const hasCamera = devices.some((d) => d.kind === 'videoinput')
        setCameraStatus(hasCamera ? 'connected' : 'disconnected')
      })
      .catch(() => setCameraStatus('disconnected'))
  }, [])

  return (
    <div className="flex items-center gap-3">
      <Indicator
        icon={<Usb className="w-3.5 h-3.5" />}
        status={usbStatus}
        label="USB"
      />
      <Indicator
        icon={<Camera className="w-3.5 h-3.5" />}
        status={cameraStatus}
        label={t('camera')}
      />
      <Indicator
        icon={<Wifi className="w-3.5 h-3.5" />}
        status={networkStatus}
        label={t('network')}
      />
    </div>
  )
}
