import { NAVI_STORE_STORAGE_KEY } from '@/features/ai-assistant/constants/ai-assistant.constants';

/**
 * The store the user picked for Navi lives in sessionStorage: it survives a reload and is shared
 * by the dashboard card and the floating panel (desktop and mobile), but a new browser session
 * starts without a choice, so people with several stores are asked again.
 */
export function readChosenNaviStoreId(): string | null {
  try {
    return sessionStorage.getItem(NAVI_STORE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveChosenNaviStoreId(storeId: string): void {
  try {
    sessionStorage.setItem(NAVI_STORE_STORAGE_KEY, storeId);
  } catch { /* ignore */ }
}
