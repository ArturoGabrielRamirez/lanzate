import { encodeWindows1252 } from '@/features/product-import/utils/encode-windows-1252';

/**
 * Offers CSV text to the browser as a file download, encoded as Windows-1252 (see `buildCsvText`: Excel in Spanish
 * opens it with the accents right and splits the columns). Client only.
 */
export function downloadCsvFile(fileName: string, csvText: string): void {
  const url = URL.createObjectURL(new Blob([encodeWindows1252(csvText).buffer as ArrayBuffer], { type: 'text/csv;charset=windows-1252' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
