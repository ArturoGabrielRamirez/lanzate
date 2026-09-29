"use server"

import { type DistributeStockData } from "@/features/products/types"
/* import { prisma } from "@/utils/prisma" */

export async function distributeProductStockData(data: DistributeStockData) {
    try {
        const { productId, distributions } = data

        console.log("arreglar o depurar distributeProductStockData", productId, distributions)

        // Get current product and its stock distribution
       /*  const product = await prisma.product.findUnique({
            where: { id: productId },
            include: {
                stock_entries: {
                    include: {
                        branch: true
                    }
                }
            }
        }) */

       /*  if (!product) {
            return {
                hasError: true,
                message: "Producto no encontrado",
                payload: null
            }
        } */

        // Calculate total current stock across all branches
      /*   const totalCurrentStock = product.stock_entries.reduce((sum, entry) => sum + entry.quantity, 0)
         */
        // Calculate total requested distribution
/*         const totalRequestedDistribution = distributions.reduce((sum, dist) => sum + dist.quantity, 0) */

        // Validate that we're not creating stock out of thin air
       /*  if (totalRequestedDistribution > totalCurrentStock) {
            return {
                hasError: true,
                message: "No se puede distribuir más stock del que está disponible actualmente en todas las sucursales",
                payload: null
            }
        } */

        // Update stock in transaction
     /*    await prisma.$transaction(async (tx) => {
            // Update branch stocks - this will redistribute existing stock
            for (const distribution of distributions) {
                if (distribution.quantity > 0) {
                    await tx.productStock.upsert({
                        where: {
                            product_id_branch_id: {
                                product_id: productId,
                                branch_id: distribution.branchId
                            }
                        },
                        update: {
                            quantity: distribution.quantity
                        },
                        create: {
                            product_id: productId,
                            branch_id: distribution.branchId,
                            quantity: distribution.quantity
                        }
                    })
                }
            }

            // Clear stock from branches that are not in the distribution
            const branchIdsInDistribution = distributions.map(d => d.branchId)
            await tx.productStock.deleteMany({
                where: {
                    product_id: productId,
                    branch_id: {
                        notIn: branchIdsInDistribution
                    }
                }
            })
        }) */

        return {
            hasError: false,
            message: "Stock redistribuido correctamente",
            payload: null
        }
    } catch (error) {
        console.error("Error redistribuyendo stock:", error)
        return {
            hasError: true,
            message: "Error al redistribuir stock",
            payload: null
        }
    }
}