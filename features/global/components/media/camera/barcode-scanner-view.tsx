'use client'

import { ScanLine, RotateCcw, AlertCircle, CheckCircle2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect } from 'react'

import { Button } from '@/features/global/components/button/button'
import { Text } from '@/features/global/components/typography/text/text'
import { useBarcodeScanner } from '@/features/global/hooks/media/use-barcode-scanner'

interface BarcodeScannerViewProps {
  onScan: (code: string) => void
  onClose: () => void
  continuous?: boolean
  onError?: () => void
}

/**
 * BarcodeScannerView — pure scanning UI, no dialog wrapper.
 *
 * Shows the camera stream with a scanning overlay and handles:
 * - Camera error states with retry
 * - Multi-camera device switching
 * - Detected barcode badge (continuous mode)
 * - Auto-close on first scan (single mode)
 */
export function BarcodeScannerView({ onScan, onClose, continuous = false, onError }: BarcodeScannerViewProps) {
  const t = useTranslations('media.barcodeScanner')
  const scanner = useBarcodeScanner(
    (code) => {
      onScan(code)
      if (!continuous) onClose()
    },
    continuous
  )

  // Start scanning as soon as the view mounts
  useEffect(() => {
    scanner.startScan()
    return () => scanner.stopScan()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Close the dialog automatically when camera is not found
  useEffect(() => {
    if (scanner.error) onError?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanner.error])

  return (
    <div className="flex flex-col gap-4">
      {/* Stream + overlay */}
      <div className="relative bg-black rounded-lg overflow-hidden aspect-video flex items-center justify-center">
        {scanner.error ? (
          <div className="flex flex-col items-center gap-3 text-white p-8 text-center">
            <AlertCircle className="w-12 h-12 text-destructive" />
            <Text size="xs">{scanner.error}</Text>
            <Button variant="secondary" size="sm" onClick={scanner.startScan}>
              {t('retry')}
            </Button>
          </div>
        ) : (
          <>
            <video
              ref={scanner.videoRef}
              playsInline
              muted
              className="w-full h-full object-cover"
            />

            {/* Scan area overlay */}
            {scanner.isScanning && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                {/* Dimmed border */}
                <div className="absolute inset-0 bg-black/40" />
                {/* Scan window */}
                <div className="relative w-64 h-32 z-10">
                  {/* Corner brackets */}
                  <span className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-white rounded-tl" />
                  <span className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-white rounded-tr" />
                  <span className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-white rounded-bl" />
                  <span className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-white rounded-br" />
                  {/* Scan line animation */}
                  <div className="absolute inset-x-0 top-0 h-0.5 bg-primary animate-[scan_2s_ease-in-out_infinite]" />
                </div>
              </div>
            )}

            {/* Loading state */}
            {!scanner.isScanning && !scanner.error && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white">
                <ScanLine className="w-12 h-12 animate-pulse" />
                <Text size="xs" tone="inherit">{t('starting')}</Text>
              </div>
            )}
          </>
        )}

        {/* Switch camera */}
        {scanner.devices.length > 1 && scanner.isScanning && (
          <Button
            variant="secondary"
            size="icon"
            className="absolute top-3 right-3 rounded-full bg-black/50 hover:bg-black/70 border-0 text-white"
            onClick={scanner.switchCamera}
          >
            <RotateCcw className="w-4 h-4" />
            <span className="sr-only">{t('switchCamera')}</span>
          </Button>
        )}

        {/* Last detected badge (continuous mode) */}
        {continuous && scanner.lastDetected && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-green-600 text-white text-xs font-mono px-3 py-1.5 rounded-full shadow-lg">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-[180px]">{scanner.lastDetected}</span>
          </div>
        )}
      </div>

      <Text size="caption" align="center">
        {continuous ? t('continuousHint') : t('singleHint')}
      </Text>
    </div>
  )
}
