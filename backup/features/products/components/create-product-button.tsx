"use client"

import { UnifiedCreateProductButton } from "@/features/products/components/unified-create-product-button"
import { type CreateProductButtonProps } from "@/features/products/types"

function CreateProductButton(props: CreateProductButtonProps) {
    return <UnifiedCreateProductButton {...props} />
}

export { CreateProductButton }