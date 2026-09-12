import type { DetailsCardBadgesProps } from "@/features/global/types/details-card.types";

/**
 * Standard "row of badges" container for a DetailsCard's `badge` slot.
 * Used even for a single badge so every DetailsCard shares the same
 * top-right header structure regardless of domain.
 */
export function DetailsCardBadges({ children }: DetailsCardBadgesProps) {
  return <div className="flex gap-1">{children}</div>;
}
