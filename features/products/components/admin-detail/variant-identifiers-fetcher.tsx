import { notFound } from "next/navigation";

import { getVariantAdminDetailAction } from "@/features/products/actions/get-variant-admin-detail.action";
import { VariantIdentifiersCard } from "@/features/products/components/admin-detail/variant-identifiers-card";
import type { VariantIdentifiersFetcherProps } from "@/features/products/types/components";

export async function VariantIdentifiersFetcher({ variantId, subdomain }: VariantIdentifiersFetcherProps) {
  const result = await getVariantAdminDetailAction(variantId, subdomain);

  if (result.hasError || !result.payload) notFound();

  return <VariantIdentifiersCard variant={result.payload} />;
}
