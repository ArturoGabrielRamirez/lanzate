import { Item } from "@/features/global/components/item/item";
import type { StatTileProps } from "@/features/global/types/stat-tile.types";

export function StatTile({
  icon,
  label,
  value,
  highlight = false,
  tooltip,
  className,
}: StatTileProps) {
  return (
    <Item
      layout="horizontal"
      variant={highlight ? "primary" : "muted"}
      iconVariant={highlight ? "primary" : "default"}
      iconSize="lg"
      icon={icon}
      label={String(value)}
      labelSize="2xl"
      description={label}
      tooltip={tooltip}
      padding="sm"
      rounded="md"
      className={className}
    />
  );
}
