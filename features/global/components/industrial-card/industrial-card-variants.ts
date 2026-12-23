import { cva } from "class-variance-authority"

/**
 * Surface of the IndustrialCard. `default` is the flat bg-card of the store and POS cards.
 * `raised` is for the detail pages: it has to stand out from the page background in light and dark.
 * - dark: the same bg-card as the dashboard cards (the page is darker, so it stands out);
 * - light: the card is white on cream and white cannot get lighter, so the whole card (content and
 *   footer too) takes the tint of the header strip, bg-card mixed with 40% of bg-muted, and the
 *   border is a bit stronger.
 */
/**
 * The `raised` surface on its own, for components that are not an IndustrialCard (the Operations home
 * items): in light the tinted card and border, in dark the plain bg-card and border-border.
 */
export const RAISED_SURFACE_CLASSNAME =
  "border-foreground/25 bg-[color-mix(in_oklch,var(--card)_60%,var(--muted))] dark:border-border dark:bg-card"

export const industrialCardVariants = cva("relative flex flex-col overflow-hidden border transition-colors", {
  variants: {
    tone: {
      default: "border-border bg-card",
      // Same wash as BaseSurface variant="info": for notices that stay a card (e.g. the branch setup checklist).
      info: "border-blue-500/20 bg-blue-500/10",
      // Same wash as BaseSurface variant="warning": for alerts that need attention (e.g. stale shifts).
      warning: "border-yellow-500/20 bg-yellow-500/10",
      raised: RAISED_SURFACE_CLASSNAME,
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
        info: "",
        warning: "",
        // Own background (data-plate look). The label's hover opacity lives in industrialCardTagVariants.
        raised: "group/header bg-muted/40",
      },
      size: {
        // As tall as its content: a text-only strip is shorter than one with a button in `action`
        auto: "",
        // Fixed 32px: an `xs` button in `action` fits without growing it, so cards side by side
        // match with or without one (the POS's search and current order)
        control: "h-8 py-0",
      },
    },
    defaultVariants: {
      tone: "default",
      size: "auto",
    },
  },
)

/** The strip's label: in `raised` it rests at 70% and comes to full opacity when the strip is hovered. */
export const industrialCardTagVariants = cva("min-w-0 truncate", {
  variants: {
    tone: {
      default: "",
      info: "",
      warning: "",
      raised: "opacity-70 transition-opacity group-hover/header:opacity-100",
    },
  },
  defaultVariants: {
    tone: "default",
  },
})
