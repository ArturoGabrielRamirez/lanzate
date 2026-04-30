import { notFound } from "next/navigation";

import { getVariantAdminDetailAction } from "@/features/products/actions/get-variant-admin-detail.action";
import { VariantIdentifiersCard } from "@/features/products/components/admin-detail/variant-identifiers-card";
import { VariantIdentityCard } from "@/features/products/components/admin-detail/variant-identity-card";
import { VariantInventoryCard } from "@/features/products/components/admin-detail/variant-inventory-card";
import type { VariantAdminDetailFetcherProps } from "@/features/products/types/components";

/**
 * Async server component — fetches variant detail and renders identity + inventory cards.
 * Wrapped in a Suspense boundary by the parent layout.
 */
export async function VariantAdminDetailFetcher({
  variantId,
  productId,
  subdomain,
}: VariantAdminDetailFetcherProps) {
  const result = await getVariantAdminDetailAction(variantId, subdomain);

  if (result.hasError || !result.payload) notFound();

  return (
    <div className="flex flex-col gap-4">
      <VariantIdentityCard
        variant={result.payload}
        productId={productId}
        subdomain={subdomain}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 grow">
        <VariantIdentifiersCard variant={result.payload} />
        <VariantInventoryCard variant={result.payload} />
      </div>
    </div>
  );
}
