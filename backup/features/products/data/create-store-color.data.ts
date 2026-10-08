"use server"

import { type CreateStoreColorArgs } from "@/features/products/types"

export async function createStoreColorData({ name, hex }: CreateStoreColorArgs) {
    console.log("arreglar o depurar createStoreColorData", name, hex)
    /*  const created = await prisma.color.create({ data: { name, rgba: (JSON.stringify([0, 0, 0, 1]) as unknown as object) } }) */
    // Since schema has optional store_id, we omit it.
    return { hasError: false, message: "Color creado", payload: null /* { id: created.id, name, hex } */ }
}


