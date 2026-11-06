
import type {
  CameraDialogProps,
  CropCoords,
  ImageEditorDialogProps,
  MediaConfig,
  UseMediaManagerReturn,
} from '@/features/global/types/media.types'
import type { StoreMediaPickerType } from '@/features/stores/types/components'

import type { ChangeEvent, RefObject } from 'react'

export interface UseStoreMediaSlotOptions {
  storeId: string
  /** Which image of the store this slot manages. */
  mediaType: StoreMediaPickerType
  /** What the store shows now: it is deleted from the storage once the new image is saved. */
  currentImageUrl?: string | null
  /** Called with the URL of the new image once the store points to it. */
  onSaved?: (url: string) => void
}

/** Props for the hidden <input type="file"> that opens the file picker. */
export interface StoreMediaSlotFileInputProps {
  ref: RefObject<HTMLInputElement | null>
  type: 'file'
  accept: string
  className: string
  'aria-hidden': true
  tabIndex: -1
  onChange: (event: ChangeEvent<HTMLInputElement>) => void
}

export type StoreMediaSlotCameraDialogProps = Pick<
  CameraDialogProps,
  'open' | 'onOpenChange' | 'onCapture' | 'maxWidth' | 'maxHeight' | 'quality'
>

/** Props for the ImageEditorDialog that frames a chosen file before anything is uploaded. */
export type StoreMediaSlotPreviewDialogProps = Required<
  Pick<
    ImageEditorDialogProps,
    | 'open'
    | 'onOpenChange'
    | 'imageFile'
    | 'onEditComplete'
    | 'imageUrl'
    | 'enableNonDestructiveCrop'
    | 'onCropCoordsComplete'
  >
> &
  Pick<ImageEditorDialogProps, 'aspectRatio'>

export interface UseStoreMediaSlotReturn {
  /** The media hook of the slot: its items go from "local" to "uploaded" and are then saved to the store. */
  manager: UseMediaManagerReturn
  config: MediaConfig
  fileInputProps: StoreMediaSlotFileInputProps
  openFilePicker: () => void
  cameraDialogProps: StoreMediaSlotCameraDialogProps
  /**
   * Set while a file that was chosen (or photographed) waits to be framed. Nothing is uploaded or
   * saved until the person confirms; cancelling leaves the store as it was. Null when there is none.
   */
  previewDialogProps: StoreMediaSlotPreviewDialogProps | null
  /** Uploads a file that was already edited and saves it, with no frame (a file edited elsewhere). */
  uploadFile: (file: File, cropCoords?: CropCoords | null) => void
}
