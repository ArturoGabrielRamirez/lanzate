import { type StoreUploadResponse } from "@/features/global/types/media";
import { prisma } from "@/utils/prisma";

export async function updateStoreBannerData(storeId: number, bannerUrl: string): Promise<StoreUploadResponse> {
    return await prisma.store.update({
        where: { id: storeId },
        data: {
            banner: bannerUrl,
            updated_at: new Date()
        },
        select: {
            id: true,
            name: true,
            logo: true,
            banner: true,
            slug: true
        }
    })
}