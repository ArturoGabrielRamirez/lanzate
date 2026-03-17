import { getTranslations } from "next-intl/server";

import { getStoreInventoryAction } from "@/features/products/actions/get-store-inventory.action";
import { InventoryListContainer } from "@/features/products/components/inventory/inventory-list-container";
import type { InventoryListFetcherProps } from "@/features/products/types";

/**
 * InventoryListFetcher Component
 *
 * Async server component that fetches inventory data and branches for a store,
 * then renders InventoryListContainer with the results.
 *
 * Designed to be wrapped in a <Suspense> boundary in the parent page.
 */
export async function InventoryListFetcher({
  storeId,
}: InventoryListFetcherProps) {
  const t = await getTranslations("products.inventory");

  // Fetch inventory and branches
  const inventoryResult = await getStoreInventoryAction(storeId);

  if (inventoryResult.hasError || !inventoryResult.payload) {
    return (
      <div className="container mx-auto py-8">
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
          <p className="text-destructive">
            {t("loadError", { defaultValue: "Error loading inventory" })}
          </p>
        </div>
      </div>
    );
  }

  return (
    <InventoryListContainer
      variants={inventoryResult.payload.variants}
      branches={inventoryResult.payload.branches}
      storeId={storeId}
    />
  );
}
