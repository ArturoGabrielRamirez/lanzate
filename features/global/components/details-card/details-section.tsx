import { Typography } from "@/features/global/components/typography/typography/typography";
import type { DetailsSectionProps } from "@/features/global/types/details-card.types";

export function DetailsSection({
  title,
  first = false,
  children,
}: DetailsSectionProps) {
  return (
    <div className="group/section flex flex-col">
      {!first && <div className="border-t border-dashed border-border/70" />}
      <div className="px-3 pt-2.5 pb-1">
        <Typography as="span" variant="eyebrow" weight="bold" className="text-xs tracking-widest text-primary opacity-60 transition-opacity group-hover/section:opacity-100">
          {title}
        </Typography>
      </div>
      <div className="flex flex-col pb-1.5 px-2 gap-1">{children}</div>
    </div>
  );
}
