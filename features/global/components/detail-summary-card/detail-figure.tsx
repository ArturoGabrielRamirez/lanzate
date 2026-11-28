import { Text } from "@/features/global/components/typography/text/text";
import type { DetailFigureProps } from "@/features/global/types/detail-summary-card.types";

/** One figure of a detail summary card: mono label, large value with an optional small suffix, and a caption. */
export function DetailFigure({ label, value, suffix, caption }: DetailFigureProps) {
  return (
    <div className="flex flex-col items-start gap-0.5 sm:items-end">
      <Text size="eyebrow">{label}</Text>
      <div className="flex items-baseline gap-1">
        <Text as="span" size="lg" tone="foreground" mono tabular>
          {value}
        </Text>
        {suffix ? (
          <Text as="span" size="xs" mono tabular data-slot="detail-figure-suffix">
            {suffix}
          </Text>
        ) : null}
      </div>
      {caption ? (
        <Text size="caption" data-slot="detail-figure-caption">
          {caption}
        </Text>
      ) : null}
    </div>
  );
}
