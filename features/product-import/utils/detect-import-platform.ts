import { TIENDANUBE_MARKER_ALIASES } from '@/features/product-import/constants/product-import.constants';
import type { ImportPlatform } from '@/features/product-import/types/product-import.types';
import { normalizeImportHeader } from '@/features/product-import/utils/map-import-columns';

/** A file with Tienda Nube's "Identificador de URL" column is a Tienda Nube bulk-upload file. */
export function detectImportPlatform(headers: readonly string[]): ImportPlatform {
  const markers: readonly string[] = TIENDANUBE_MARKER_ALIASES;
  return headers.some((header) => markers.includes(normalizeImportHeader(header))) ? 'tiendanube' : 'generic';
}
