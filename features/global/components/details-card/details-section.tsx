import { Text } from "@/features/global/components/typography/text/text";
import type { DetailsSectionProps } from "@/features/global/types/details-card.types";
import { cn } from "@/features/shadcn/utils/cn";

export function DetailsSection({
  title,
  first = false,
  children,
}: DetailsSectionProps) {
  return (
    <div className={cn("flex flex-col", !first && "pt-2")}>
      <div className="px-3 pt-2.5 pb-1">
        <Text as="span" size="eyebrow" tone="primary" weight="bold">
          {title}
        </Text>
      </div>
      <div className="flex flex-col px-3 pb-1.5">{children}</div>
    </div>
  );
}
