import { OFFLINE_LOCALES } from '@/features/offline/constants/offline.constants'
import type { OfflineStoreAccess } from '@/features/offline/types/offline-storage.types'
import { diffOfflineAccess } from '@/features/offline/utils/diff-offline-access'

/**
 * Every saved page a store can have in `lanzate-docs-v1`: its two homes (`operations` for the owner, the bare home
 * for an employee), in every locale. It does not depend on the role the person had, so a role change leaves nothing
 * behind. Used to forget the pages of a store the person lost (`DELETE_DOCS`).
 */
export function listStoreDocumentUrls(subdomain: string): string[] {
  return OFFLINE_LOCALES.flatMap((locale) => [`/${locale}/stores/${subdomain}`, `/${locale}/stores/${subdomain}/operations`])
}

/**
 * The saved pages to forget when the access went from `previous` to `next`: the stores that are gone (the subdomain
 * comes from `previous`, the only list that still has the lost store). A store that only lost `canSell` keeps its
 * pages: the person still has access to it and nothing would save them again if the preload is still fresh.
 */
export function listLostStoreDocumentUrls(previous: OfflineStoreAccess[], next: OfflineStoreAccess[]): string[] {
  const lostIds = new Set(diffOfflineAccess(previous, next).lostStoreIds)
  const subdomains = new Set(previous.filter((store) => lostIds.has(store.id)).map((store) => store.subdomain))

  return Array.from(subdomains).flatMap(listStoreDocumentUrls)
}
