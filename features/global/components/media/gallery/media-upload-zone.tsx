'use client'

import { Camera, UploadCloud } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'

import { Button } from '@/features/global/components/button/button'
import { Text } from '@/features/global/components/typography/text/text'
import { FIELD_RADIUS_CLASSNAME } from '@/features/global/constants/form-field.constants'
import type { MediaUploadZoneProps } from '@/features/global/types/media.types'

/**
 * MediaUploadZone — drag-and-drop zone + file picker button + optional camera trigger.
 *
 * Uses native HTML5 drag events (no external DnD library).
 * Activates visual feedback on dragover and resets on dragleave/drop.
 */
export function MediaUploadZone({
  onFilesSelected,
  onCameraOpen,
  accept,
  multiple = true,
  disabled,
  maxItems,
  currentCount = 0,
  className,
}: MediaUploadZoneProps) {
  const t = useTranslations('media.uploadZone')
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)

  const isAtLimit = maxItems !== undefined && currentCount >= maxItems

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    if (!disabled && !isAtLimit) setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    // Only reset if leaving the zone entirely (not a child element)
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragging(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    if (disabled || isAtLimit) return
    const files = Array.from(e.dataTransfer.files)
    if (files.length > 0) onFilesSelected(files)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    if (files.length > 0) onFilesSelected(files)
    // Reset so the same file can be re-selected
    e.target.value = ''
  }

  return (
    // Exception: a drop zone that also opens the file picker on click. It stays a div because it is a
    // drag-and-drop target around a hidden file input, not a labelled button
    <div
      role="button"
      tabIndex={disabled || isAtLimit ? -1 : 0}
      aria-label={t('aria')}
      className={[
        `relative flex flex-col items-center justify-center gap-2 ${FIELD_RADIUS_CLASSNAME} border-2 border-dashed p-4 transition-colors cursor-pointer`,
        isDragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/40',
        (disabled || isAtLimit) ? 'opacity-50 cursor-not-allowed pointer-events-none' : '',
        className ?? '',
      ].join(' ')}
      onClick={() => !disabled && !isAtLimit && inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          if (!disabled && !isAtLimit) inputRef.current?.click()
        }
      }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        type="file"
        multiple={multiple}
        accept={accept?.join(',') ?? 'image/*'}
        className="hidden"
        onChange={handleInputChange}
        disabled={disabled || isAtLimit}
        aria-hidden
      />

      <UploadCloud className="w-8 h-8 text-muted-foreground" />

      <div className="text-center">
        <Text size="xs" tone="inherit" weight="medium">
          {isAtLimit ? t('limitReached') : t('uploadPrompt')}
        </Text>
        {!isAtLimit && (
          <Text size="caption" className="mt-0.5">
            {accept?.join(', ') ?? t('imagesButton')}
            {maxItems !== undefined && ` · ${currentCount} / ${maxItems}`}
          </Text>
        )}
      </div>

      {onCameraOpen && !isAtLimit && !disabled && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-1"
          onClick={(e) => {
            e.stopPropagation()
            onCameraOpen()
          }}
        >
          <Camera className="w-4 h-4 mr-1.5" />
          {t('cameraButton')}
        </Button>
      )}
    </div>
  )
}
