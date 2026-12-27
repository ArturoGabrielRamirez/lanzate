import { cva } from "class-variance-authority";

export const itemVariants = cva("flex min-w-0 transition-colors", {
  variants: {
    layout: {
      horizontal: "flex-row items-center",
      vertical: "flex-col items-center text-center",
    },
    size: {
      sm: "gap-2",
      md: "gap-3",
      lg: "gap-4",
      xl: "gap-5",
      "2xl": "gap-6",
    },
  },
  defaultVariants: {
    layout: "horizontal",
    size: "md",
  },
});

export const itemIconContainerVariants = cva(
  "flex shrink-0 items-center justify-center",
  {
    variants: {
      size: {
        xs: "h-6 w-6 [&_svg]:size-3.5",
        sm: "h-7 w-7",
        md: "h-9 w-9",
        lg: "h-11 w-11",
        xl: "h-14 w-14",
        "2xl": "h-18 w-18",
      },
      rounded: {
        // Same 4px as the form fields (see baseSurfaceSizeVariants "control").
        control: "rounded-[4px]",
        none: "rounded-none",
        md: "rounded-md",
        full: "rounded-full",
      },
      iconVariant: {
        default: "bg-muted text-foreground",
        primary: "bg-primary/10 border border-primary/30 text-primary",
        secondary: "bg-secondary text-secondary-foreground",
        muted: "bg-muted/60 text-muted-foreground",
        destructive: "bg-destructive/10 text-destructive",
        outline: "border border-border bg-transparent text-foreground",
        ghost: "bg-transparent text-muted-foreground",
        warning: "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400",
        info: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
        success: "bg-green-500/10 text-green-600 dark:text-green-400",
        // Decorative category colors (e.g. dashboard admin cards) use a stronger
        // 50% wash instead of the 10% used by the semantic status colors above,
        // since these need to read as distinct categories, not subtle accents.
        violet: "bg-violet-500/50 text-violet-600 dark:text-violet-400",
        pink: "bg-pink-500/50 text-pink-600 dark:text-pink-400",
        emerald: "bg-emerald-500/50 text-emerald-600 dark:text-emerald-400",
        orange: "bg-orange-500/50 text-orange-600 dark:text-orange-400",
        indigo: "bg-indigo-500/50 text-indigo-600 dark:text-indigo-400",
        amber: "bg-amber-500/50 text-amber-600 dark:text-amber-400",
        slate: "bg-slate-500/50 text-slate-600 dark:text-slate-400",
      },
      // Mirrors the parent Item's `hover` prop (see baseSurfaceVariants) so the
      // icon follows the same hover treatment as the rest of the row — requires
      // the Item root to carry the `group` class, which it does by default.
      hover: {
        none: "",
        default: "",
        muted: "",
        primary: "group-hover:border group-hover:border-primary/30 group-hover:bg-primary/10 group-hover:text-primary",
      },
    },
    defaultVariants: {
      size: "md",
      rounded: "md",
      iconVariant: "default",
      hover: "none",
    },
  },
);

/**
 * Maps the palette-based `iconVariant` keys above to their underlying Tailwind
 * color family, so `iconBgOpacity` can recompute the background at an arbitrary
 * opacity via `color-mix()` instead of a fixed Tailwind opacity modifier.
 * Semantic variants (default/primary/secondary/muted/destructive/outline/ghost)
 * aren't listed here — `iconBgOpacity` has no effect on them.
 */
export const ICON_COLOR_HUES = {
  warning: "yellow",
  info: "blue",
  success: "green",
  violet: "violet",
  pink: "pink",
  emerald: "emerald",
  orange: "orange",
  indigo: "indigo",
  amber: "amber",
  slate: "slate",
} as const;

/**
 * Corner registration marks that appear when an Item is hovered (prop `hoverCorners`), the same
 * motif as IndustrialCard / BlueprintFrame but revealed on hover. The Item root is the `group`.
 * Only opacity and translate move (compositor). Enter is a touch slower and eases out, exit is
 * quicker and eases in, matching the tooltips (120ms in / 100ms out). The spatial nudge is
 * motion-safe only; with reduced motion it is a plain fade. Also shown when a wrapping link has
 * keyboard focus (focus lives on the link, not inside the Item).
 */
export const ITEM_CORNER_BASE_CLASSNAME = [
  "pointer-events-none absolute z-10 size-2 border-primary opacity-0",
  "transition-[opacity,translate] duration-100 ease-in",
  "group-hover:opacity-100 group-hover:duration-150 group-hover:ease-out",
  "in-[a:focus-visible]:opacity-100 in-[a:focus-visible]:duration-150 in-[a:focus-visible]:ease-out",
  "motion-safe:group-hover:translate-0 motion-safe:in-[a:focus-visible]:translate-0",
].join(" ");

export const ITEM_CORNER_POSITIONS = [
  "top-0 left-0 border-t border-l motion-safe:-translate-x-0.5 motion-safe:-translate-y-0.5",
  "top-0 right-0 border-t border-r motion-safe:translate-x-0.5 motion-safe:-translate-y-0.5",
  "bottom-0 left-0 border-b border-l motion-safe:-translate-x-0.5 motion-safe:translate-y-0.5",
  "bottom-0 right-0 border-b border-r motion-safe:translate-x-0.5 motion-safe:translate-y-0.5",
] as const;

/**
 * Soft background opacity (%) for the palette `iconVariant`s (violet, pink,
 * emerald, orange, indigo, amber, slate...). Their default wash is 50%; pass this
 * as `iconBgOpacity`, or use `iconTint="soft"` on the Item, when the icon box should read as a light tint instead
 * (e.g. the category cards on the Operations home).
 */
export const ITEM_ICON_SOFT_BG_OPACITY = 15;

export const itemLabelVariants = cva(
  "block font-medium leading-none truncate w-[90%]",
  {
    variants: {
      size: {
        sm: "text-xs",
        md: "text-sm",
        lg: "text-base",
        xl: "text-lg",
        "2xl": "text-xl",
      },
    },
    defaultVariants: { size: "md" },
  },
);

export const itemDescriptionVariants = cva(
  "text-muted-foreground leading-snug truncate text-wrap",
  {
    variants: {
      size: {
        sm: "text-xs",
        md: "text-xs",
        lg: "text-sm",
        xl: "text-sm",
        "2xl": "text-base",
      },
    },
    defaultVariants: { size: "md" },
  },
);
