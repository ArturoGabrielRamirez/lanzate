'use server'

import { requireAuth } from '@/features/auth/utils'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants'
import { getVariantByBarcodeData } from '@/features/products/data/get-variant-by-barcode.data'
import { isStockTracked } from '@/features/products/utils/is-stock-tracked'
import type { PosVariantResult } from '@/features/sales/types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * Requires the caller to belong to the store before returning anything —
 * this had no auth/access check at all before, exposing wholesale cost
 * and stock for any product in any store to anyone who knew/guessed a
 * barcode + storeId (docs/account-store-branch-lifecycle.md §7, categoría C).
 */
export async function getVariantByBarcodeAction(barcode: string, storeId: string) {
  return actionWrapper<PosVariantResult>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED)

    await requireStoreAccessForAction(storeId, dbUser.id)

    const variant = await getVariantByBarcodeData(barcode, storeId)

    if (!variant) {
      throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND)
    }

    const totalStock = variant.inventory.reduce((sum, inv) => sum + inv.quantity, 0)
    const variantLabel =
      variant.attributeValues.length > 0
        ? variant.attributeValues.map((av) => av.attributeValue.value).join(' / ')
        : null

    const result: PosVariantResult = {
      variantId: variant.id,
      productId: variant.product.id,
      productName: variant.product.name,
      sku: variant.sku,
      price: variant.price.toNumber(),
      cost: variant.cost?.toNumber() ?? 0,
      totalStock,
      trackInventory: isStockTracked({ productTrackInventory: variant.product.trackInventory, variantTrackInventory: variant.trackInventory }),
      imageUrl: variant.product.images[0]?.url ?? null,
      variantLabel,
      isDigital: variant.product.isDigital,
    }

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.FETCHED, result)
  })
}
