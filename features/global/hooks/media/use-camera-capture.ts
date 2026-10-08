'use client'

import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState } from 'react'

import {
  CAMERA_CAPTURE_QUALITY,
  CAMERA_VIDEO_IDEAL_HEIGHT,
  CAMERA_VIDEO_IDEAL_WIDTH,
  IMAGE_EXPORT_QUALITY,
} from '@/features/global/constants/media.constants'
import type { UseCameraCaptureReturn } from '@/features/global/types/media.types'

/**
 * Low-level camera hook. Manages the MediaStream lifecycle, device enumeration,
 * photo capture, and preview. Does NOT know about upload or storage.
 *
 * Usage:
 *   const camera = useCameraCapture()
 *   camera.openCamera() → starts stream
 *   camera.capturePhoto() → freezes frame, sets capturedImageUrl
 *   camera.confirmPhoto(0.85) → fires onCapture(file) callback
 */
export function useCameraCapture(onCapture?: (file: File) => void): UseCameraCaptureReturn {
  const t = useTranslations('media.camera')
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const [isCameraOpen, setIsCameraOpen] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [capturedImageUrl, setCapturedImageUrl] = useState<string | null>(null)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment')
  const [error, setError] = useState<string | null>(null)

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setIsStreaming(false)
  }, [])

  const startCamera = useCallback(async () => {
    try {
      setError(null)

      // Stop any existing stream before starting a new one
      streamRef.current?.getTracks().forEach((track) => track.stop())

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: CAMERA_VIDEO_IDEAL_WIDTH }, height: { ideal: CAMERA_VIDEO_IDEAL_HEIGHT } },
        audio: false,
      })

      streamRef.current = stream

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        setIsStreaming(true)
      }

      // Enumerate devices after gaining permissions
      const allDevices = await navigator.mediaDevices.enumerateDevices()
      setDevices(allDevices.filter((d) => d.kind === 'videoinput'))
    } catch (err) {
      console.error('useCameraCapture: startCamera error', err)
      setError(t('permissionError'))
    }
  }, [facingMode, t])

  const capturePhoto = useCallback(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !isStreaming) return

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')?.drawImage(video, 0, 0)

    const url = canvas.toDataURL('image/jpeg', CAMERA_CAPTURE_QUALITY)
    setCapturedImageUrl(url)
    stopCamera()
  }, [isStreaming, stopCamera])

  const confirmPhoto = useCallback(
    (quality = IMAGE_EXPORT_QUALITY) => {
      const canvas = canvasRef.current
      if (!canvas || !capturedImageUrl) return

      const supportsWebP = canvas.toDataURL('image/webp').startsWith('data:image/webp')
      const outputFormat = supportsWebP ? 'image/webp' : 'image/jpeg'
      const ext = supportsWebP ? 'webp' : 'jpg'

      canvas.toBlob(
        (blob) => {
          if (!blob) return
          const file = new File([blob], `camera_${Date.now()}.${ext}`, {
            type: outputFormat,
            lastModified: Date.now(),
          })
          onCapture?.(file)
        },
        outputFormat,
        quality
      )
    },
    [capturedImageUrl, onCapture]
  )

  const retakePhoto = useCallback(() => {
    if (capturedImageUrl) {
      setCapturedImageUrl(null)
    }
    startCamera()
  }, [capturedImageUrl, startCamera])

  const switchCamera = useCallback(() => {
    setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'))
  }, [])

  const openCamera = useCallback(() => {
    setIsCameraOpen(true)
  }, [])

  const closeCamera = useCallback(() => {
    stopCamera()
    if (capturedImageUrl) setCapturedImageUrl(null)
    setError(null)
    setIsCameraOpen(false)
  }, [stopCamera, capturedImageUrl])

  // Start/stop stream when dialog opens/closes
  useEffect(() => {
    if (isCameraOpen && !capturedImageUrl) {
      startCamera()
    }
    return () => {
      stopCamera()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCameraOpen])

  // Restart when facing mode changes (only if streaming was already active)
  useEffect(() => {
    if (isCameraOpen && isStreaming) {
      startCamera()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facingMode])

  return {
    videoRef,
    canvasRef,
    isStreaming,
    isCameraOpen,
    capturedImageUrl,
    devices,
    error,
    startCamera,
    stopCamera,
    capturePhoto,
    confirmPhoto,
    retakePhoto,
    switchCamera,
    openCamera,
    closeCamera,
  }
}
