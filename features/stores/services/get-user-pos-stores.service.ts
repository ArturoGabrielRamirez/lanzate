/**
 * Get User POS Stores Service
 *
 * Business logic layer for fetching stores tailored for POS display.
 * Handles mapping from database Store records to PosStore type.
 *
 * @param userId - The ID of the user who owns the stores
 * @returns Array of PosStore items configured for POS
 */
import { MARKETPLACE_COMMISSION_BY_PLAN } from "@/features/marketplace/constants/commission.constants";
import type { PosStore } from "@/features/sales/types/pos.types";
import { POS_CHECKOUT_MODES } from "@/features/stores/constants/pos-settings.constants";
import { findUserPosStoresData } from "@/features/stores/data/find-user-pos-stores.data";

// A default saved before a mode was withdrawn (e.g. QUOTE) falls back to PAID,
// so the POS never preloads a mode the checkout no longer offers.
function toPosCheckoutMode(mode: string | undefined): PosStore["defaultCheckoutMode"] {
  return (POS_CHECKOUT_MODES as readonly string[]).includes(mode ?? "")
    ? (mode as PosStore["defaultCheckoutMode"])
    : "PAID";
}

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
    defaultCheckoutMode: toPosCheckoutMode(store.posSettings?.defaultCheckoutMode),
    depositDefaultPercent: Number(
      store.posSettings?.depositDefaultPercent ?? 30,
    ),
    showProductCost: store.posSettings?.showProductCost ?? false,
    notesRequirement: (store.posSettings?.notesRequirement ?? "OPTIONAL") as PosStore["notesRequirement"],
    customerRequirement: (store.posSettings?.customerRequirement ?? "OPTIONAL") as PosStore["customerRequirement"],
    mpFeeRate: MARKETPLACE_COMMISSION_BY_PLAN[store.owner?.subscription?.accountType ?? "FREE"],
    isMpConnected: store.mpConnection?.status === "CONNECTED",
  }));

  return posStores;
}
