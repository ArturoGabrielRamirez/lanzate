import type { BadgeOverflowListProps } from "@/features/global/types/details-card.types";

export function BadgeOverflowList({ values, max = 3 }: BadgeOverflowListProps) {
  const visible = values.slice(0, max);
  const overflow = values.length - max;

  return (
    <div className="flex flex-wrap gap-1 justify-end">
      {visible.map((v) => (
        <span
          key={v}
          className="inline-flex items-center rounded-md border border-border px-1.5 py-0.5 text-[10px] font-medium text-foreground"
        >
          {v}
        </span>
      ))}
      {overflow > 0 && (
        <span className="inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
          +{overflow}
        </span>
      )}
    </div>
  );
}
