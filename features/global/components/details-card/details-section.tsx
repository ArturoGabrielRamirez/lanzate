import { Text } from "@/features/global/components/typography/text/text";
import type { DetailsSectionProps } from "@/features/global/types/details-card.types";

export function DetailsSection({
  title,
  first = false,
  children,
}: DetailsSectionProps) {
  return (
    <div className="flex flex-col">
      {/* Inset like the rows: the divider stops where they do, not at the edges of the card */}
      {!first && (
        <div className="px-3">
          <div className="border-t border-dashed border-border/70" />
        </div>
      )}
      <div className="px-3 pt-2.5 pb-1">
        <Text as="span" size="eyebrow" tone="primary" weight="bold">
          {title}
        </Text>
      </div>
      <div className="flex flex-col px-3 pb-1.5">{children}</div>
    </div>
  );
}
