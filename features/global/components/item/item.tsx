"use client";

import { Slot } from "@radix-ui/react-slot";
import { type HTMLMotionProps } from "framer-motion";
import * as motion from "motion/react-client";
import * as React from "react";

import {
  baseSurfaceSizeVariants,
  baseSurfaceVariants,
} from "@/features/global/components/base-surface/base-surface-variants";
import {
  ICON_COLOR_HUES,
  ITEM_CORNER_BASE_CLASSNAME,
  ITEM_CORNER_POSITIONS,
  ITEM_ICON_SOFT_BG_OPACITY,
  itemDescriptionVariants,
  itemIconContainerVariants,
  itemLabelVariants,
  itemVariants,
} from "@/features/global/components/item/item-variants";
import { ShortcutBadge } from "@/features/global/components/keyboard-shortcuts/shortcut-hint";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/features/global/components/tooltip/tooltip";
import { Text } from "@/features/global/components/typography/text/text";
import type { ItemProps } from "@/features/global/types/item.types";
import { cn } from "@/features/shadcn/utils/cn";

const statusDotColors = {
  success: "bg-green-500",
  error: "bg-destructive",
  warning: "bg-yellow-500",
  info: "bg-blue-500",
} as const;

function Item({
  className,
  // BaseSurface props
  variant = "default",
  hover = "none",
  padding = "md",
  rounded = "lg",
  interactive,
  asChild,
  // Item layout props
  layout = "horizontal",
  size = "md",
  // Content slots
  icon,
  label,
  description,
  descriptionClassName,
  suffix,
  iconVariant = "default",
  iconBgOpacity,
  iconTint,
  hoverCorners,
  iconRounded = "md",
  iconSize,
  labelSize,
  showStatusDot,
  statusDotColor = "success",
  animate,
  layoutId,
  selected,
  grainy,
  tooltip,
  meta,
  shortcutKey,
  children,
  ref,
  ...props
}: ItemProps) {
  const isEmpty =
    !children && !icon && !label && !description && !meta && !suffix;

  const iconHue = ICON_COLOR_HUES[iconVariant as keyof typeof ICON_COLOR_HUES];
  const resolvedIconBgOpacity =
    iconBgOpacity ?? (iconTint === "soft" ? ITEM_ICON_SOFT_BG_OPACITY : undefined);
  const iconBgStyle =
    iconHue && resolvedIconBgOpacity !== undefined
      ? { backgroundColor: `color-mix(in oklch, var(--color-${iconHue}-500) ${resolvedIconBgOpacity}%, transparent)` }
      : undefined;

  const rootClassName = cn(
    "group",
    baseSurfaceVariants({ variant, hover }),
    baseSurfaceSizeVariants({ padding, rounded }),
    itemVariants({ layout, size }),
    interactive && "cursor-pointer select-none active:scale-[0.98]",
    selected && "border-primary ring-2 ring-primary/20 bg-primary/5",
    grainy && "overflow-hidden relative",
    shortcutKey && "relative",
    className,
  );

  const grainyOverlay = grainy && (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 rounded-[inherit] opacity-[0.65] mix-blend-overlay dark:opacity-[0.12] dark:mix-blend-normal"
      style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='300' height='300' filter='url(%23n)'/%3E%3C/svg%3E")`,
        backgroundRepeat: "repeat",
        backgroundSize: "200px 200px",
      }}
    />
  );

  const cornerMarks = hoverCorners && (
    <>
      {ITEM_CORNER_POSITIONS.map((position) => (
        <span
          key={position}
          data-slot="item-corner"
          aria-hidden="true"
          className={cn(ITEM_CORNER_BASE_CLASSNAME, position)}
        />
      ))}
    </>
  );

  const content = isEmpty ? (
    <div
      data-slot="item-empty"
      className="flex w-full flex-col items-center justify-center gap-2 py-2 text-muted-foreground/40"
    >
      <div className="h-8 w-8 rounded-lg bg-muted" />
      <div className="h-2 w-16 rounded bg-muted" />
    </div>
  ) : children ? (
    children
  ) : (
    <>
      {icon && (
        <div
          data-slot="item-icon"
          className={cn(
            itemIconContainerVariants({
              size: iconSize ?? size,
              iconVariant,
              rounded: iconRounded,
              hover,
            }),
            "relative shrink-0",
          )}
          style={iconBgStyle}
        >
          {icon}
          {showStatusDot && (
            <span
              data-slot="item-status-dot"
              className={cn(
                "absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full ring-2 ring-background",
                statusDotColors[statusDotColor],
              )}
            />
          )}
        </div>
      )}

      {(label || description) && (
        <div
          data-slot="item-content"
          className={cn(
            "flex min-w-0 flex-col w-full",
            layout === "horizontal" && "flex-1",
            layout === "vertical" && "items-center",
          )}
        >
          {label && (
            <span
              data-slot="item-label"
              className={cn(itemLabelVariants({ size: labelSize ?? size }))}
            >
              {label}
            </span>
          )}
          {description && (
            <span
              data-slot="item-description"
              className={cn(
                itemDescriptionVariants({ size }),
                label && "mt-0.5",
                descriptionClassName,
              )}
            >
              {description}
            </span>
          )}
          {meta && (
            <span
              data-slot="item-meta"
              className={cn(
                itemDescriptionVariants({ size }),
                "mt-0.5 text-emerald-500",
              )}
            >
              {meta}
            </span>
          )}
        </div>
      )}

      {suffix && (
        <div
          data-slot="item-suffix"
          className="ml-auto flex shrink-0 items-center"
        >
          {suffix}
        </div>
      )}
    </>
  );

  let renderedItem: React.ReactElement;

  if (asChild) {
    renderedItem = (
      <Slot
        ref={ref}
        data-slot="item"
        data-layout={layout}
        data-interactive={interactive || undefined}
        data-selected={selected || undefined}
        className={rootClassName}
        {...props}
      >
        {content as React.ReactElement}
      </Slot>
    );
  } else if (animate) {
    renderedItem = (
      <motion.div
        ref={ref as React.Ref<HTMLDivElement>}
        data-slot="item"
        data-layout={layout}
        data-interactive={interactive || undefined}
        data-selected={selected || undefined}
        layoutId={layoutId}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className={rootClassName}
        {...(props as Omit<
          HTMLMotionProps<"div">,
          "ref" | "animate" | "initial" | "transition"
        >)}
      >
        {grainyOverlay}
        {cornerMarks}
        {content}
        {shortcutKey && <ShortcutBadge letter={shortcutKey} />}
      </motion.div>
    );
  } else {
    renderedItem = (
      <div
        ref={ref}
        data-slot="item"
        data-layout={layout}
        data-interactive={interactive || undefined}
        data-selected={selected || undefined}
        className={rootClassName}
        {...props}
      >
        {grainyOverlay}
        {cornerMarks}
        {content}
        {shortcutKey && <ShortcutBadge letter={shortcutKey} />}
      </div>
    );
  }

  if (tooltip) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{renderedItem}</TooltipTrigger>
        <TooltipContent>
          <Text size="inherit" tone="inherit">{tooltip}</Text>
        </TooltipContent>
      </Tooltip>
    );
  }

  return renderedItem;
}

Item.displayName = "Item";

export { Item, itemIconContainerVariants, itemVariants };
