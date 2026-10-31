/** What the page asks the background removal worker. */
export interface BackgroundRemovalWorkerRequest {
  file: File
}

/** What the background removal worker answers: progress reports, then the result or an error. */
export type BackgroundRemovalWorkerMessage =
  | { type: 'progress'; key: string; current: number; total: number }
  | { type: 'done'; blob: Blob }
  | { type: 'error'; message: string }
