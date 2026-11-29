/** Offers CSV text as a UTF-8 download. Deliberately differs from product-import's `downloadCsvFile` (UTF-8 with BOM vs Windows-1252). Client only. */
export function downloadCsvBlob(filename: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
