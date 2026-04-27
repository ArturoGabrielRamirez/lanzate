'use server'

import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants'
import { getVariantByBarcodeData } from '@/features/products/data/get-variant-by-barcode.data'
import type { PosVariantResult } from '@/features/sales/types'

export async function getVariantByBarcodeAction(barcode: string, storeId: string) {
  return actionWrapper<PosVariantResult>(async () => {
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
      promotionalPrice: variant.promotionalPrice?.toNumber() ?? null,
      cost: variant.cost?.toNumber() ?? 0,
      totalStock,
      imageUrl: variant.product.images[0]?.url ?? null,
      variantLabel,
    }

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.FETCHED, result)
  })
}
