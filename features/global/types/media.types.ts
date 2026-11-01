import type { MessageValues } from '@/features/global/types'
import type { BackgroundRemovalStage } from '@/features/global/types/background-removal-progress.types'

import type { Dispatch, RefObject, SetStateAction } from 'react'


// ============================================================
// Upload Types & Config
// ============================================================

export type UploadType =
  | 'user-avatar'
  | 'user-banner'
  | 'product-image'
  | 'product-video'
  | 'store-logo'
  | 'store-banner'
  | 'receipt'
  | 'payment-qr'

export interface MediaConfig {
  uploadType: UploadType
  aspectRatio?: number         // undefined = libre (sin restricción)
  maxWidth: number
  maxHeight: number
  quality: number              // 0–1
  maxFileSizeMB: number
  accept: string[]
}

export const MEDIA_CONFIGS: Record<UploadType, MediaConfig> = {
  'user-avatar': {
    uploadType: 'user-avatar',
    aspectRatio: 1,
    maxWidth: 800,
    maxHeight: 800,
    quality: 0.9,
    maxFileSizeMB: 2,
    accept: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  },
  'user-banner': {
    uploadType: 'user-banner',
    aspectRatio: 16 / 9,
    maxWidth: 1920,
    maxHeight: 1080,
    quality: 0.85,
    maxFileSizeMB: 5,
    accept: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  },
  'product-image': {
    uploadType: 'product-image',
    aspectRatio: 1,
    maxWidth: 1200,
    maxHeight: 1200,
    quality: 0.85,
    maxFileSizeMB: 3,
    accept: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  },
  'product-video': {
    uploadType: 'product-video',
    aspectRatio: 16 / 9,
    maxWidth: 1920,
    maxHeight: 1080,
    quality: 0.8,
    maxFileSizeMB: 50,
    accept: ['video/mp4', 'video/webm'],
  },
  'store-logo': {
    uploadType: 'store-logo',
    aspectRatio: 1,
    maxWidth: 500,
    maxHeight: 500,
    quality: 0.9,
    maxFileSizeMB: 2,
    accept: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/svg+xml'],
  },
  'store-banner': {
    uploadType: 'store-banner',
    aspectRatio: 3,
    maxWidth: 1920,
    maxHeight: 640,
    quality: 0.85,
    maxFileSizeMB: 5,
    accept: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  },
  'receipt': {
    uploadType: 'receipt',
    maxWidth: 1920,
    maxHeight: 2560,
    quality: 0.85,
    maxFileSizeMB: 5,
    accept: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic'],
  },
  'payment-qr': {
    uploadType: 'payment-qr',
    aspectRatio: 1,
    maxWidth: 800,
    maxHeight: 800,
    quality: 0.85,
    maxFileSizeMB: 5,
    accept: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic'],
  },
}

// ============================================================
// Media Item (in-memory or already uploaded)
// ============================================================

export type MediaItemStatus = 'local' | 'uploading' | 'uploaded' | 'error'

export interface MediaItem {
  id: string
  url: string                  // objectURL si local, URL pública si remoto
  file?: File                  // presente si no se ha subido aún
  altText?: string
  position: number
  isPrimary: boolean
  status: MediaItemStatus
  errorMessage?: string
  errorMessageValues?: MessageValues
  /** Non-destructive crop coordinates set via the re-crop dialog in the product form. */
  cropCoords?: CropCoords | null
  /**
   * The item as it was before its file was replaced with an edited one, while the new file is
   * still being uploaded. If the upload fails the item goes back to it; when it succeeds the file
   * it points to is the one that is no longer needed.
   */
  replaced?: MediaItem
}

// ============================================================
// Camera
// ============================================================

export interface CameraDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCapture: (file: File) => void
  title?: string
  maxWidth?: number
  maxHeight?: number
  quality?: number
}

export interface CameraViewProps {
  onCapture: (file: File) => void
  onClose: () => void
  maxWidth?: number
  maxHeight?: number
  quality?: number
}

export interface UseCameraCaptureReturn {
  videoRef: RefObject<HTMLVideoElement | null>
  canvasRef: RefObject<HTMLCanvasElement | null>
  isStreaming: boolean
  isCameraOpen: boolean
  capturedImageUrl: string | null
  devices: MediaDeviceInfo[]
  error: string | null
  startCamera: () => Promise<void>
  stopCamera: () => void
  capturePhoto: () => void
  confirmPhoto: (quality?: number) => void
  retakePhoto: () => void
  switchCamera: () => void
  openCamera: () => void
  closeCamera: () => void
}

// ============================================================
// Barcode Scanner
// ============================================================

export interface BarcodeScannerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onScan: (code: string) => void
  continuous?: boolean         // POS: sigue escaneando; formulario: para al primer scan
  title?: string
  /** Shows a "write manually" link below the camera view; opt-in so existing callers (POS, variant forms) are unaffected. */
  onManualEntry?: () => void
  /** Shows a "Volver" footer button; opt-in, for callers that have a previous screen to go back to (e.g. method selection). */
  onGoBack?: () => void
  /** Pass true when opening this dialog from inside another already-open drawer-mobile dialog — renders as a vaul NestedRoot so the outer drawer scales back instead of both closing. */
  nested?: boolean
}

export interface BarcodeManualEntryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (code: string) => void
  title?: string
  /** Pass true when opening this dialog from inside another already-open drawer-mobile dialog — renders as a vaul NestedRoot so the outer drawer scales back instead of both closing. */
  nested?: boolean
}

export interface UseBarcodeScannerReturn {
  videoRef: RefObject<HTMLVideoElement | null>
  isScanning: boolean
  lastDetected: string | null
  devices: MediaDeviceInfo[]
  error: string | null
  startScan: () => Promise<void>
  stopScan: () => void
  switchCamera: () => void
}

// ============================================================
// Image Cropper
// ============================================================

export interface ImageCropperDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  imageFile: File | null
  onCropComplete: (croppedFile: File) => void
  aspectRatio?: number
  maxWidth?: number
  maxHeight?: number
  quality?: number
}

// ============================================================
// Background Remover
// ============================================================

export type EditMode = 'none' | 'erase' | 'restore'

export interface BackgroundRemoverDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  imageFile: File | null
  onProcessed: (file: File) => void
}

export interface UseCanvasEditorReturn {
  // State (render-safe)
  editMode: EditMode
  setEditMode: Dispatch<SetStateAction<EditMode>>
  brushSize: number
  setBrushSize: Dispatch<SetStateAction<number>>
  opacity: number
  setOpacity: Dispatch<SetStateAction<number>>
  zoom: number
  setZoom: Dispatch<SetStateAction<number>>
  isDrawing: boolean
  historyIndex: number
  historyStack: ImageData[]
  canvasInitialized: boolean
  canvasDimensions: { width: number; height: number } | null
  previewUrl: string | null
  // Callbacks (render-safe)
  handleDrawStart: (e: React.PointerEvent<HTMLCanvasElement>) => void
  handleDrawMove: (e: React.PointerEvent<HTMLCanvasElement>) => void
  handleDrawEnd: () => void
  saveToHistory: () => void
  undo: () => void
  redo: () => void
  resetCanvas: () => void
  cleanup: () => void
  // Refs — only use in JSX ref prop or effects, never access .current during render
  refs: {
    canvasRef: RefObject<HTMLCanvasElement | null>
    compareCanvasRef: RefObject<HTMLCanvasElement | null>
  }
}

export interface UseBackgroundRemoverReturn {
  isProcessing: boolean
  /** Real progress of the run, 0 to 100 (see advanceBackgroundRemovalProgress). */
  progress: number
  /** Downloading the AI model (first time only) or processing the image. */
  stage: BackgroundRemovalStage
  error: string | null
  processedBlob: Blob | null
  previewUrl: string | null
  removeBackground: (file: File) => Promise<void>
  cleanup: () => void
}

// ============================================================
// Image Crop Hook
// ============================================================

export interface UseImageCropReturn {
  file: File | null
  isOpen: boolean
  startCropping: (file: File) => void
  cancelCropping: () => void
}

// ============================================================
// Image Crop — Non-destructive coordinates
// ============================================================

/**
 * Resolution-independent crop coordinates stored as 0.0–1.0 decimal fractions.
 * `x` and `y` are the top-left origin of the visible crop window relative to the original image.
 * `width` and `height` are the visible crop window size as fractions of the original image.
 * `scale` is the zoom factor applied to the image (1.0 = 100%, 1.5 = 150%).
 */
export interface CropCoords {
  x: number
  y: number
  width: number
  height: number
  scale: number
}

/**
 * Props for the non-destructive crop view component.
 * Accepts a URL (already-uploaded image or blob URL) and emits CropCoords on confirm.
 */
export interface NonDestructiveCropViewProps {
  src: string
  aspectRatio?: number
  initialCoords?: CropCoords
  onComplete: (coords: CropCoords) => void
  onCancel: () => void
}

// ============================================================
// Editor Component Props
// ============================================================

export interface CropViewProps {
  file: File
  aspectRatio?: number
  maxWidth?: number
  maxHeight?: number
  quality?: number
  onComplete: (file: File) => void
  onCancel: () => void
}

export interface CanvasEditorViewProps {
  editor: UseCanvasEditorReturn
}

export interface BackgroundRemoverViewProps {
  file: File
  onComplete: (file: File) => void
  onCancel: () => void
}

// ============================================================
// Media Manager (high-level composition)
// ============================================================

export interface MediaManagerConfig {
  mediaConfig: MediaConfig
  entityId: string             // userId, productId, storeId, etc.
  maxItems?: number            // undefined = sin límite
  enableCamera?: boolean
  enableEditor?: boolean       // crop + bg removal
  enableAiGeneration?: boolean // futuro placeholder
  initialItems?: MediaItem[]   // restaurar items previos al montar (solo status='uploaded')
  /**
   * When true the manager never deletes a file that was already saved (the one a removed or
   * replaced item pointed to): the form that owns the items deletes them once it is saved, because
   * until then the database still points to them. Files that were never saved are deleted anyway.
   */
  deferDeletion?: boolean
  onUploadComplete?: (items: MediaItem[]) => void
}

export interface UseMediaManagerReturn {
  items: MediaItem[]
  // Agregar
  addFiles: (files: File[]) => void
  openCamera: () => void
  // Editar
  /** Opens the editor on an item; an item that is already uploaded is downloaded first. */
  openEditor: (itemId: string) => Promise<void>
  /** Puts an edited file in the place of an item (same position, primary and alt text) and uploads it. */
  replaceItem: (itemId: string, file: File) => void
  // Ordenar
  reorder: (fromIndex: number, toIndex: number) => void
  setPrimary: (itemId: string) => void
  // Eliminar
  removeItem: (itemId: string) => void
  /** Takes an item out of the list without deleting its file (it was saved somewhere else). */
  discardItem: (itemId: string) => void
  // Upload
  uploadAll: () => Promise<void>
  uploadItem: (itemId: string) => Promise<void>
  // Estado
  isUploading: boolean
  uploadProgress: Record<string, number>
  // Dialog state
  cameraOpen: boolean
  setCameraOpen: (open: boolean) => void
  editorOpen: boolean
  setEditorOpen: (open: boolean) => void
  editorTarget: MediaItem | null
}

// ============================================================
// File Upload
// ============================================================

export interface UploadMediaInput {
  file: File
  uploadType: UploadType
  entityId: string
}

export interface UploadMediaResult {
  url: string
  path: string
  bucket: string
}

export interface DeleteMediaInput {
  url: string
  uploadType: UploadType
}

export interface GetUserMediaInput {
  uploadType: UploadType
  entityId: string
}

export interface GetUserMediaResult {
  urls: string[]
  count: number
}

// ============================================================
// File Selection & Validation
// ============================================================

export interface FileValidationOptions {
  maxFileSizeMB?: number
  maxWidth?: number
  maxHeight?: number
  minWidth?: number
  minHeight?: number
  accept?: string[]
}

export interface UseFileUploadReturn {
  isUploading: boolean
  progress: number
  upload: (input: UploadMediaInput) => Promise<string | null>
  cancel: () => void
}

export interface UseUploadHistoryReturn {
  urls: string[]
  isLoading: boolean
  addUrl: (url: string) => void
  removeUrl: (url: string) => void
  reload: () => Promise<void>
}

// ============================================================
// Image Editor Dialog (combined crop + bg removal)
// ============================================================

export interface ImageEditorDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  imageFile: File | null
  onEditComplete: (editedFile: File) => void
  aspectRatio?: number
  enableCrop?: boolean
  enableBackgroundRemoval?: boolean
  // Non-destructive crop path — when imageUrl is provided, the dialog drives NonDestructiveCropView
  imageUrl?: string
  enableNonDestructiveCrop?: boolean
  initialCropCoords?: CropCoords | null
  onCropCoordsComplete?: (coords: CropCoords) => void
}

// ============================================================
// Gallery UI
// ============================================================

export interface MediaGridProps {
  items: MediaItem[]
  onRemove?: (id: string) => void
  onEdit?: (id: string) => void
  onReorder?: (fromIndex: number, toIndex: number) => void
  onSetPrimary?: (id: string) => void
  columns?: 1 | 2 | 3 | 4
  disabled?: boolean
}

export interface MediaItemProps {
  item: MediaItem
  index: number
  total: number
  onRemove?: () => void
  onEdit?: () => void
  onMoveUp?: () => void
  onMoveDown?: () => void
  onSetPrimary?: () => void
  disabled?: boolean
}

export interface MediaUploadZoneProps {
  onFilesSelected: (files: File[]) => void
  onCameraOpen?: () => void
  accept?: string[]
  multiple?: boolean
  disabled?: boolean
  maxItems?: number
  currentCount?: number
  className?: string
}

// ============================================================
// MediaField (React Hook Form wrapper)
// ============================================================

export interface MediaFieldProps {
  name: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: any
  config: MediaConfig & { entityId: string }
  multiple?: boolean
  maxItems?: number
  enableCamera?: boolean
  enableEditor?: boolean
  disabled?: boolean
  label?: string
  description?: string
}

// ============================================================
// BarcodeScannerButton
// ============================================================

export interface BarcodeScannerButtonProps {
  onScan: (code: string) => void
  disabled?: boolean
  tooltip?: string
}

// ============================================================
// Media Manager dialogs
// ============================================================

export interface MediaManagerDialogsProps {
  /** The media hook whose camera and editor dialogs are drawn. */
  manager: UseMediaManagerReturn
  /** Sizes and aspect ratio of the image: for the camera capture and the crop. */
  mediaConfig: MediaConfig
  /** Draws the camera dialog (opened with `manager.openCamera`). Default false. */
  enableCamera?: boolean
  cameraTitle?: string
  /** Draws the editor dialog (opened with `manager.openEditor`). Default true. */
  enableEditor?: boolean
  /** Offers "remove background" in the editor next to the crop. Default true. */
  enableBackgroundRemoval?: boolean
}
