'use client'

import { Camera } from 'lucide-react'

import { CameraView } from '@/features/global/components/media/camera/camera-view'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog'
import type { CameraDialogProps } from '@/features/global/types/media.types'

/**
 * CameraDialog — opens the camera inside a responsive dialog.
 * On mobile: slides up as a bottom drawer (responsive="drawer-mobile").
 * On desktop: centered modal.
 *
 * Usage:
 *   <CameraDialog
 *     open={open}
 *     onOpenChange={setOpen}
 *     onCapture={(file) => handleFile(file)}
 *     title="Tomar foto del producto"
 *   />
 */
export function CameraDialog({
  open,
  onOpenChange,
  onCapture,
  title = 'Tomar foto',
  maxWidth,
  maxHeight,
  quality,
}: CameraDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="lg" className="p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-0">
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-5 w-5" />
            {title}
          </DialogTitle>
        </DialogHeader>

        <div className="p-6">
          <CameraView
            onCapture={onCapture}
            onClose={() => onOpenChange(false)}
            maxWidth={maxWidth}
            maxHeight={maxHeight}
            quality={quality}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
