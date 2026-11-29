/** What an export action returns: the file to download, or the message to show. */
export type ExportCsvResult = { filename: string; csv: string } | { error: string }

export interface ExportCsvButtonProps {
  /** Text of the button (already translated). */
  label: string
  /** Builds the CSV on the server; the button downloads it. */
  onExport: () => Promise<ExportCsvResult>
}
