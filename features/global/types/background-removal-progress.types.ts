/** What the background removal is doing now: nothing reported yet, downloading the AI model, or processing the image. */
export type BackgroundRemovalStage = 'idle' | 'downloading' | 'processing'

/** Bytes downloaded and expected of one resource (the model, a WebAssembly file...). */
export interface BackgroundRemovalDownload {
  current: number
  total: number
}

export interface BackgroundRemovalProgressState {
  /** Every resource the library has reported downloading, by its key. */
  downloads: Record<string, BackgroundRemovalDownload>
  /** Progress of the whole run, 0 to 100. Never goes back. */
  percent: number
  stage: BackgroundRemovalStage
}
