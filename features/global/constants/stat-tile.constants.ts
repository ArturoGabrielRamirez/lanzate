/** Border and figure colors of a StatTile by `tone`. */
export const STAT_TILE_TONE_CLASSNAME = {
  primary: { border: "border-primary/40", figure: "text-primary" },
  warning: { border: "border-amber-500/40", figure: "text-amber-600 dark:text-amber-400" },
  destructive: { border: "border-destructive/40", figure: "text-destructive" },
} as const
