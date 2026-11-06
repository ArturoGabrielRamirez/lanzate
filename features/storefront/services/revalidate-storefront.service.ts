import { revalidatePath } from 'next/cache'

import { routing } from '@/i18n/routing'
import { prisma } from '@/lib/prisma'

/**
 * Revalidate Storefront
 *
 * Marks every page of one store's public storefront (home, /products and
 * product pages, in every locale) to be regenerated on its next visit (M28).
 * Called after anything that changes what those cached pages show: campaign
 * prices, product data and visibility. Stock isn't one of them — it's read
 * live in the browser (M25).
 *
 * Must run in a Server Function or Route Handler. Never throws: a failed
 * revalidation only means the page waits for its `revalidate` backstop.
 */
export async function revalidateStorefront(store: { subdomain: string } | { storeId: string }): Promise<void> {
  try {
    const subdomain = 'subdomain' in store
      ? store.subdomain
      : (await prisma.store.findUnique({ where: { id: store.storeId }, select: { subdomain: true } }))?.subdomain

    if (!subdomain) return
    for (const locale of routing.locales) {
      revalidatePath(`/${locale}/s/${subdomain}`, 'layout')
    }
  } catch (error) {
    console.error('[revalidateStorefront] failed', error)
  }
}
