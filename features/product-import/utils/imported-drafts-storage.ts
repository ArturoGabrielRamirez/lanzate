import { IMPORTED_DRAFTS_STORAGE_PREFIX } from '@/features/product-import/constants/product-import-ui.constants';

const keyOf = (storeId: string) => `${IMPORTED_DRAFTS_STORAGE_PREFIX}${storeId}`;

/** Ids of the products the last import of this store created (this browser only). Never throws. */
export function readImportedDraftIds(storeId: string): string[] {
  try {
    const raw = window.localStorage.getItem(keyOf(storeId));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveImportedDraftIds(storeId: string, ids: readonly string[]): void {
  try {
    window.localStorage.setItem(keyOf(storeId), JSON.stringify(ids));
  } catch {
    // Storage can be blocked or full: the banner just won't show, the import itself is not affected
  }
}

export function clearImportedDraftIds(storeId: string): void {
  try {
    window.localStorage.removeItem(keyOf(storeId));
  } catch {
    // see saveImportedDraftIds
  }
}
