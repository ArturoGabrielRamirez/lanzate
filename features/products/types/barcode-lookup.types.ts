/**
 * Barcode Lookup Types
 *
 * Covers the result structure returned by the barcode lookup
 * fallback chain (Open Food Facts → Open Beauty Facts → UPCitemdb → ez-catalog).
 */

/** Data pre-filled into the product form after a successful barcode lookup. */
export interface BarcodeLookupResult {
  name: string;
  brand: string | null;
  description: string | null;
  imageUrl: string | null;
  /** Which API source returned the match, for debugging / attribution. */
  source: 'open-food-facts' | 'open-beauty-facts' | 'upcitemdb' | 'ez-catalog';
}
