/**
 * Get User POS Stores Service
 *
 * Business logic layer for fetching stores tailored for POS display.
 * Handles mapping from database Store records to PosStore type.
 *
 * @param userId - The ID of the user who owns the stores
 * @returns Array of PosStore items configured for POS
 */
import type { PosStore } from "@/features/sales/types/pos.types";
import { MARKETPLACE_COMMISSION_BY_PLAN } from "@/features/marketplace/constants/commission.constants";
import { findUserPosStoresData } from "@/features/stores/data/find-user-pos-stores.data";

export async function getUserPosStoresService(
  userId: string,
): Promise<PosStore[]> {
  const stores = await findUserPosStoresData(userId);

  const posStores: PosStore[] = stores.map((store) => ({
    id: store.id,
    name: store.name,
    subdomain: store.subdomain,
    logoUrl: store.logoUrl ?? null,
    taxRate: Number(store.taxRate),
    defaultFulfillmentType: (store.posSettings?.defaultFulfillmentType ??
      "PICKUP") as PosStore["defaultFulfillmentType"],
    defaultCheckoutMode: (store.posSettings?.defaultCheckoutMode ??
      "PAID") as PosStore["defaultCheckoutMode"],
    depositDefaultPercent: Number(
      store.posSettings?.depositDefaultPercent ?? 30,
    ),
    quoteDefaultExpirationDays:
      store.posSettings?.quoteDefaultExpirationDays ?? 7,
    showProductCost: store.posSettings?.showProductCost ?? false,
    roundTotals: store.posSettings?.roundTotals ?? false,
    notesRequirement: (store.posSettings?.notesRequirement ?? "OPTIONAL") as PosStore["notesRequirement"],
    customerRequirement: (store.posSettings?.customerRequirement ?? "OPTIONAL") as PosStore["customerRequirement"],
    mpFeeRate: MARKETPLACE_COMMISSION_BY_PLAN[store.owner?.subscription?.accountType ?? "FREE"],
  }));

  return posStores;
}
