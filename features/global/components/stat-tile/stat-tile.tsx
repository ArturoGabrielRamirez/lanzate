import { itemIconContainerVariants } from "@/features/global/components/item/item-variants"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/features/global/components/tooltip/tooltip"
import { Text } from "@/features/global/components/typography/text/text"
import { STAT_TILE_TONE_CLASSNAME } from "@/features/global/constants/stat-tile.constants"
import type { StatTileProps } from "@/features/global/types/stat-tile.types"
import { cn } from "@/features/shadcn/utils/cn"

/**
 * Square tile of the industrial detail style (as in the cash shift): muted label, solid value,
 * flat border. One component for the figures of a page and for the steps of a timeline: icon (bare
 * or in a tinted box), label, value (mono figure or plain text), description, alignment and faded
 * state are all optional. `highlight` tints the border. Put several in a grid.
 */
export function StatTile({
  icon,
  iconVariant,
  label,
  value,
  description,
  align = "start",
  mono = true,
  pulse = false,
  dimmed = false,
  highlight = false,
  tone,
  tooltip,
  className,
}: StatTileProps) {
  const centered = align === "center"
  const iconBox = icon && iconVariant ? (
    <span className={cn(itemIconContainerVariants({ size: "sm", rounded: "control", iconVariant }), "relative mb-1")}>
      {pulse && (
        <span aria-hidden="true" className="absolute inset-0 -z-10 rounded-[4px] bg-current opacity-20 motion-safe:animate-ping" />
      )}
      {icon}
    </span>
  ) : null
  const inlineIcon = icon && !iconVariant ? icon : null

  const tile = (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1 border p-3",
        centered && "items-center text-center",
        tone ? STAT_TILE_TONE_CLASSNAME[tone].border : highlight ? "border-primary/40" : "border-border",
        dimmed && "opacity-50",
        className,
      )}
    >
      {iconBox}
      {(label || inlineIcon) && (
        <div className="flex items-center gap-1.5 text-muted-foreground">
          {inlineIcon}
          {label && <Text size="caption">{label}</Text>}
        </div>
      )}
      {mono ? (
        <Text size="lg" tone="inherit" mono tabular className={tone ? STAT_TILE_TONE_CLASSNAME[tone].figure : undefined}>
          {value}
        </Text>
      ) : (
        <Text size="sm" tone="inherit" weight="medium">
          {value}
        </Text>
      )}
      {description && <Text size="caption">{description}</Text>}
    </div>
  )

  if (!tooltip) return tile

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{tile}</TooltipTrigger>
        <TooltipContent>
          <Text size="inherit" tone="inherit">{tooltip}</Text>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
