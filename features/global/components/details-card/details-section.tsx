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
        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">
          {title}
        </span>
      </div>
      <div className="flex flex-col pb-1.5 px-2 gap-1">{children}</div>
    </div>
  );
}
