import { slugify } from '@/features/global/utils/slugify';
import {
  IMPORT_FALLBACK_SKU_PREFIX,
  IMPORT_MAX_SKU_LENGTH,
} from '@/features/product-import/constants/product-import.constants';

/** Makes a typed SKU fit the store format (A-Z, 0-9, hyphen). Returns "" when nothing usable is left. */
export function sanitizeImportSku(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, IMPORT_MAX_SKU_LENGTH)
    .replace(/-+$/g, '');
}

/** "Remera Azul Grande" -> "RAG"; "Zapatilla" -> "ZAP"; no letters at all -> "PRD". */
export function buildSkuPrefix(name: string): string {
  const words = slugify(name).split('-').filter(Boolean);
  if (words.length === 0) return IMPORT_FALLBACK_SKU_PREFIX;
  const prefix =
    words.length === 1
      ? words[0].slice(0, 3)
      : words
          .slice(0, 3)
          .map((word) => word[0])
          .join('');
  return prefix.toUpperCase();
}

/**
 * Hands out SKUs like "RA-001", "RA-002" that never collide with `taken`
 * (the store's SKUs plus every SKU written in the file). Every SKU it returns is added to `taken`.
 */
export function createImportSkuGenerator(taken: Set<string>): (name: string) => string {
  const counters = new Map<string, number>();
  return (name) => {
    const prefix = buildSkuPrefix(name);
    let counter = counters.get(prefix) ?? 0;
    let sku: string;
    do {
      counter += 1;
      sku = `${prefix}-${String(counter).padStart(3, '0')}`;
    } while (taken.has(sku));
    counters.set(prefix, counter);
    taken.add(sku);
    return sku;
  };
}
