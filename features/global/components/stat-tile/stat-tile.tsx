import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/features/global/components/tooltip/tooltip";
import { Text } from "@/features/global/components/typography/text/text";
import type { StatTileProps } from "@/features/global/types/stat-tile.types";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Square tile of the industrial detail style (as in the cash shift): muted label, solid mono value,
 * flat border. `highlight` tints the border. Put several in a grid, above the list of rows.
 */
export function StatTile({
  icon,
  label,
  value,
  highlight = false,
  tooltip,
  className,
}: StatTileProps) {
  const tile = (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1 border p-3",
        highlight ? "border-primary/40" : "border-border",
        className,
      )}
    >
      <div className="flex items-center gap-1.5 text-muted-foreground">
        {icon}
        <Text size="caption">{label}</Text>
      </div>
      <Text size="lg" tone="inherit" mono tabular>
        {value}
      </Text>
    </div>
  );

  if (!tooltip) return tile;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{tile}</TooltipTrigger>
        <TooltipContent>
          <Text size="inherit" tone="inherit">{tooltip}</Text>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
