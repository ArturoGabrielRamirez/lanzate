"use client";

import { BatchCard } from "@/features/product-expiry/components/batch-card";
import type { BatchCardListProps } from "@/features/product-expiry/types/batch-card.types";

/** The batches as a list of cards (the batches table on a phone). */
export function BatchCardList({ batches, storeId, subdomain, isOwnerOrAdmin }: BatchCardListProps) {
  return (
    <div className="flex flex-col gap-3">
      {batches.map((batch) => (
        <BatchCard key={batch.id} batch={batch} storeId={storeId} subdomain={subdomain} isOwnerOrAdmin={isOwnerOrAdmin} />
      ))}
    </div>
  );
}
