import type { UploadType } from '@/features/global/types/media.types'

/** A file of the storage that was uploaded while a form was open and that nothing saved points to. */
export interface UnsavedMediaFile {
  url: string
  uploadType: UploadType
}

export interface UseDiscardUnsavedMediaOnCloseOptions {
  /** Whether the dialog of the form is open. The files are discarded when it goes from open to closed. */
  isOpen: boolean
  /** The files uploaded so far that the form has not saved. Read when the dialog closes, so it can read the latest values. */
  getUnsavedFiles: () => UnsavedMediaFile[]
  /** Called after the files were sent to be deleted, so the form can forget the items that pointed to them. */
  onDiscarded?: () => void
}

export interface UseDiscardUnsavedMediaOnCloseReturn {
  /** Tell the hook the form was saved: closing the dialog now keeps its files. Valid until the dialog opens again. */
  markSaved: () => void
}
