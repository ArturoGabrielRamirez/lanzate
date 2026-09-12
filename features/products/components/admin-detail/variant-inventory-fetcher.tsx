import { notFound } from "next/navigation";

import { getVariantAdminDetailAction } from "@/features/products/actions/get-variant-admin-detail.action";
import { VariantInventoryCard } from "@/features/products/components/admin-detail/variant-inventory-card";
import type { VariantInventoryFetcherProps } from "@/features/products/types/components";

export async function VariantInventoryFetcher({ variantId, subdomain }: VariantInventoryFetcherProps) {
  const result = await getVariantAdminDetailAction(variantId, subdomain);

  if (result.hasError || !result.payload) notFound();

  return <VariantInventoryCard variant={result.payload} />;
}
