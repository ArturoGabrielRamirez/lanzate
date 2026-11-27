import { Text } from "@/features/global/components/typography/text/text";
import type { DetailsSectionProps } from "@/features/global/types/details-card.types";

export function DetailsSection({
  title,
  first = false,
  children,
}: DetailsSectionProps) {
  return (
    <div className="flex flex-col">
      {!first && <div className="border-t border-dashed border-border/70" />}
      <div className="px-3 pt-2.5 pb-1">
        <Text as="span" size="eyebrow" tone="muted" weight="bold">
          {title}
        </Text>
      </div>
      <div className="flex flex-col px-3 pb-1.5">{children}</div>
    </div>
  );
}
