'use client'

import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import {
  BARCODE_DEBOUNCE_MS,
  BARCODE_FORMATS,
  CAMERA_VIDEO_IDEAL_HEIGHT,
  CAMERA_VIDEO_IDEAL_WIDTH,
} from '@/features/global/constants/media.constants'
import type { UseBarcodeScannerReturn } from '@/features/global/types/media.types'

// ─── BarcodeDetector type (not in standard lib.dom yet) ───────────────────────
interface BarcodeDetectorType {
  detect(source: HTMLVideoElement | HTMLCanvasElement | ImageBitmap): Promise<Array<{ rawValue: string }>>
}
declare const BarcodeDetector: {
  new(options?: { formats?: string[] }): BarcodeDetectorType
  getSupportedFormats(): Promise<string[]>
}


/**
 * useBarcodeScanner — low-level barcode scanning hook.
 *
 * Detection strategy (two levels):
 * 1. Native `BarcodeDetector` API (Chrome, Edge, Samsung browser)
 * 2. `@zxing/library` BrowserMultiFormatReader (Firefox, Safari fallback)
 *
 * This hook does NOT reuse `useCameraCapture` because barcode scanning
 * continuously analyzes video frames rather than capturing a single photo.
 *
 * @param onDetected - Called when a barcode is successfully scanned
 * @param continuous - `true` keeps scanning after detection (POS mode)
 *                     `false` stops and calls onDetected once (form mode)
 */
export function useBarcodeScanner(
  onDetected: (code: string) => void,
  continuous = false
): UseBarcodeScannerReturn {
  const t = useTranslations('media.camera')
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const readerRef = useRef<any>(null)
  const lastDetectionRef = useRef<{ code: string; timestamp: number } | null>(null)
  const isDetectingRef = useRef(false)
  const facingModeRef = useRef<'user' | 'environment'>('environment')

  const [isScanning, setIsScanning] = useState(false)
  const [lastDetected, setLastDetected] = useState<string | null>(null)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [error, setError] = useState<string | null>(null)

  const isNativeSupported = typeof window !== 'undefined' && 'BarcodeDetector' in window

  // ─── Debounced detection handler ──────────────────────────────────────────
  const handleDetected = useCallback(
    (code: string) => {
      const now = Date.now()
      const last = lastDetectionRef.current

      // Debounce: ignore same code scanned repeatedly within DEBOUNCE_MS
      if (last && last.code === code && now - last.timestamp < BARCODE_DEBOUNCE_MS) return

      lastDetectionRef.current = { code, timestamp: now }
      setLastDetected(code)
      onDetected(code)
    },
    [onDetected]
  )

  // ─── Stop scan ────────────────────────────────────────────────────────────
  const stopScan = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (readerRef.current) {
      try { readerRef.current.reset() } catch { /* already reset */ }
      readerRef.current = null
    }
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setIsScanning(false)
  }, [])

  // ─── BarcodeDetector rAF loop ─────────────────────────────────────────────
  const startNativeScan = useCallback(
    (video: HTMLVideoElement, detector: BarcodeDetectorType) => {
      const tick = async () => {
        if (!isDetectingRef.current && video.readyState >= 2) {
          isDetectingRef.current = true
          try {
            const barcodes = await detector.detect(video)
            if (barcodes.length > 0) {
              handleDetected(barcodes[0].rawValue)
              if (!continuous) {
                stopScan()
                return
              }
            }
          } catch {
            // detect() can throw on empty frames — ignore
          } finally {
            isDetectingRef.current = false
          }
        }
        rafRef.current = requestAnimationFrame(tick)
      }
      rafRef.current = requestAnimationFrame(tick)
    },
    [continuous, handleDetected, stopScan]
  )

  // ─── ZXing fallback scan ──────────────────────────────────────────────────
  const startZxingScan = useCallback(
    async (video: HTMLVideoElement, deviceId: string | null) => {
      const { BrowserMultiFormatReader } = await import('@zxing/library')
      const reader = new BrowserMultiFormatReader()
      readerRef.current = reader

      await reader.decodeFromVideoDevice(deviceId, video, (result, _err) => {
        if (!result) return
        // ZXing fires callback with NotFoundException when no barcode — check getText
        try {
          const code = result.getText?.()
          if (code) {
            handleDetected(code)
            if (!continuous) stopScan()
          }
        } catch {
          // NotFoundException or parse error — ignore
        }
      })
    },
    [continuous, handleDetected, stopScan]
  )

  // ─── Start scan ───────────────────────────────────────────────────────────
  const startScan = useCallback(async () => {
    setError(null)
    setLastDetected(null)
    lastDetectionRef.current = null

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facingModeRef.current,
          width: { ideal: CAMERA_VIDEO_IDEAL_WIDTH },
          height: { ideal: CAMERA_VIDEO_IDEAL_HEIGHT },
        },
        audio: false,
      })

      streamRef.current = stream

      // Enumerate devices after getting permission
      const allDevices = await navigator.mediaDevices.enumerateDevices()
      setDevices(allDevices.filter((d) => d.kind === 'videoinput'))

      const video = videoRef.current
      if (!video) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }

      video.srcObject = stream
      await video.play()
      setIsScanning(true)

      if (isNativeSupported) {
        const detector = new BarcodeDetector({
          formats: [...BARCODE_FORMATS],
        })
        startNativeScan(video, detector)
      } else {
        const activeTrack = stream.getVideoTracks()[0]
        const deviceId = activeTrack?.getSettings().deviceId ?? null
        await startZxingScan(video, deviceId)
      }
    } catch (err) {
      const name = err instanceof DOMException ? err.name : ''
      const isDeviceNotFound = name === 'NotFoundError' || name === 'DevicesNotFoundError'
      const msg = isDeviceNotFound ? t('deviceNotFoundError') : t('permissionError')
      setError(msg)
      toast.error(msg)
    }
  }, [isNativeSupported, startNativeScan, startZxingScan, t])

  // ─── Switch camera ────────────────────────────────────────────────────────
  const switchCamera = useCallback(() => {
    facingModeRef.current = facingModeRef.current === 'user' ? 'environment' : 'user'
    if (isScanning) {
      stopScan()
      startScan()
    }
  }, [isScanning, stopScan, startScan])

  // ─── Cleanup on unmount ───────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      stopScan()
    }
  }, [stopScan])

  return {
    videoRef,
    isScanning,
    lastDetected,
    devices,
    error,
    startScan,
    stopScan,
    switchCamera,
  }
}
