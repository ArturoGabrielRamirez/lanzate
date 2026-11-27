import { cva } from "class-variance-authority"

/**
 * Surface of the IndustrialCard. `default` is the flat bg-card of the store and POS cards.
 * `raised` is for the detail pages: it has to stand out from the page background in light and dark.
 * - dark: bg-card mixed with a bit of foreground (6%) (the palette is untouched);
 * - light: the card is already white on cream and white cannot get lighter, so the border is a bit
 *   stronger (the tinted header strip does the rest, see industrialCardHeaderVariants).
 */
export const industrialCardVariants = cva("relative flex flex-col overflow-hidden border transition-colors", {
  variants: {
    tone: {
      default: "border-border bg-card",
      raised: "border-foreground/25 bg-card dark:border-border dark:bg-[color-mix(in_oklch,var(--card)_94%,var(--foreground))]",
    },
  },
  defaultVariants: {
    tone: "default",
  },
})

/** Mono data-plate strip on top of the card. */
export const industrialCardHeaderVariants = cva(
  "flex items-center justify-between border-b border-border px-3 py-1.5 font-mono text-[10px] tracking-wide text-muted-foreground",
  {
    variants: {
      tone: {
        default: "",
        // Own background (data-plate look). The label's hover opacity lives in industrialCardTagVariants.
        raised: "group/header bg-muted/40",
      },
    },
    defaultVariants: {
      tone: "default",
    },
  },
)

/** The strip's label: in `raised` it rests at 70% and comes to full opacity when the strip is hovered. */
export const industrialCardTagVariants = cva("min-w-0 truncate", {
  variants: {
    tone: {
      default: "",
      raised: "opacity-70 transition-opacity group-hover/header:opacity-100",
    },
  },
  defaultVariants: {
    tone: "default",
  },
})
