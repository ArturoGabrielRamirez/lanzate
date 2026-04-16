/**
 * Print Layout
 *
 * Minimal layout for print-only pages (receipts, invoices).
 * No sidebar, no header, no navigation chrome.
 */
export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
