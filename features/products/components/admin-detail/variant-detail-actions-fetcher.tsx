import { notFound } from "next/navigation";

import { getVariantAdminDetailAction } from "@/features/products/actions/get-variant-admin-detail.action";
import { VariantDetailActionsCard } from "@/features/products/components/admin-detail/variant-detail-actions-card";
import type { VariantDetailActionsFetcherProps } from "@/features/products/types/components";

export async function VariantDetailActionsFetcher({ variantId, subdomain }: VariantDetailActionsFetcherProps) {
  const result = await getVariantAdminDetailAction(variantId, subdomain);

  if (result.hasError || !result.payload) notFound();

  return <VariantDetailActionsCard variant={result.payload} subdomain={subdomain} />;
}
