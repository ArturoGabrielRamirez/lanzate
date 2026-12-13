import { Slot, Slottable } from "@radix-ui/react-slot";
import * as React from "react";

import { Badge } from "@/features/global/components/badge/badge";
import { ShortcutBadge } from "@/features/global/components/keyboard-shortcuts/shortcut-hint";
import { Spinner } from "@/features/global/components/spinner/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/features/global/components/tooltip/tooltip";
import { Text } from "@/features/global/components/typography/text/text";
import { FIELD_RADIUS_CLASSNAME } from "@/features/global/constants/form-field.constants";
import { type ButtonProps, type ButtonSize, type ButtonStatusDot } from "@/features/global/types/button.types";
import { buttonVariants } from "@/features/shadcn/components/ui/button";
import { cn } from "@/features/shadcn/utils/cn";

/** Filter-row sizes take the height of their shadcn twin and add the field radius. */
const FIELD_SIZES: Partial<Record<ButtonSize, "lg" | "icon-lg">> = {
  field: "lg",
  "icon-field": "icon-lg",
};

/** Icon-only on mobile (`hideTextOnMobile`): the same square as the `icon*` twin of each size. */
const MOBILE_SQUARE_CLASSNAMES: Partial<Record<ButtonSize, string>> = {
  default: "max-md:size-8 max-md:gap-0 max-md:px-0",
  xs: "max-md:size-6 max-md:gap-0 max-md:px-0",
  sm: "max-md:size-7 max-md:gap-0 max-md:px-0",
  lg: "max-md:size-9 max-md:gap-0 max-md:px-0",
};

/** `statusDot`: the colors of the success / warning / muted badges, solid, ringed in the page ground. */
const STATUS_DOT_CLASSNAMES: Record<ButtonStatusDot, string> = {
  success: "bg-green-500",
  warning: "bg-amber-500",
  muted: "bg-muted-foreground",
};

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      startIcon,
      endIcon,
      isLoading,
      rounded,
      tooltip,
      noTooltip,
      canGlow,
      shortcutKey,
      hideTextOnMobile,
      badge,
      statusDot,
      disabled,
      children,

      asChild = false,
      ...props
    },
    ref,
  ) => {
    const getVariantClasses = () => {
      const classes: string[] = [];

      if (variant === "secondary") {
        classes.push(
          "bg-primary/10 text-primary hover:bg-primary/30 dark:bg-primary/10 dark:hover:bg-primary/40",
        );
      }

      if (variant === "ghost") {
        classes.push("text-foreground");
      }

      // A wide row should not shrink when pressed (the 0.9 scale is meant for compact buttons)
      if (variant === "row") {
        classes.push("text-foreground active:scale-100");
      }

      if (variant === "outline") {
        classes.push(
          "border border-primary text-primary bg-transparent dark:border-primary dark:text-primary",
        );
      }

      if (canGlow) {
        if (variant === "default" || variant === "secondary") {
          if (rounded) {
            classes.push(
              "shadow-[0_4px_20px_rgba(0,0,0,0.2)] hover:shadow-[0_8px_30px_rgba(0,0,0,0.25)] dark:shadow-[0_0_20px_rgba(255,107,74,0.6)] dark:hover:shadow-[0_0_35px_rgba(255,107,74,0.7)]",
            );
          } else {
            classes.push(
              "shadow-[0_4px_14px_0_rgba(0,0,0,0.15)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.2)] dark:shadow-[0_0_15px_rgba(255,107,74,0.5)] dark:hover:shadow-[0_0_25px_rgba(255,107,74,0.6)]",
            );
          }
        } else if (variant === "outline") {
          if (rounded) {
            classes.push(
              "shadow-[0_4px_20px_rgba(0,0,0,0.12)] hover:shadow-[0_8px_30px_rgba(0,0,0,0.18)] dark:shadow-[0_0_20px_rgba(255,107,74,0.4)] dark:hover:shadow-[0_0_35px_rgba(255,107,74,0.6)]",
            );
          } else {
            classes.push(
              "shadow-[0_4px_14px_0_rgba(0,0,0,0.1)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.15)] dark:shadow-[0_0_15px_rgba(255,107,74,0.3)] dark:hover:shadow-[0_0_25px_rgba(255,107,74,0.5)]",
            );
          }
        } else if (variant === "ghost") {
          classes.push(
            "hover:shadow-[0_0_15px_rgba(255,107,74,0.3)] dark:hover:shadow-[0_0_20px_rgba(255,107,74,0.4)]",
          );
        } else if (variant === "destructive") {
          classes.push(
            "shadow-[0_4px_14px_0_rgba(220,38,38,0.15)] hover:shadow-[0_6px_20px_rgba(220,38,38,0.2)] dark:shadow-[0_0_15px_rgba(220,38,38,0.4)] dark:hover:shadow-[0_0_25px_rgba(220,38,38,0.5)]",
          );
        }
      }

      return classes.join(" ");
    };

    const fieldSize = size ? FIELD_SIZES[size] : undefined;
    const baseClasses = buttonVariants({
      variant,
      size: fieldSize ?? (size as Exclude<ButtonSize, "field" | "icon-field"> | null | undefined),
      className: undefined,
    });
    const variantClasses = getVariantClasses();

    const isDisabled = isLoading || disabled;
    const showBadge = badge !== undefined && badge > 0;
    // asChild: the button's look and behaviour go onto its only child (a Link, an <a>) instead of
    // wrapping it in a <button>, so there is a single interactive element with the right role
    const Comp = asChild ? Slot : "button";
    const button = (
      <Comp
        ref={ref}
        className={cn(
          baseClasses,
          // Every global Button has the same 4px radius as the form fields, whatever its size
          // (the shadcn base uses 6px, 8px and 12px by size). The public storefront imports the
          // shadcn Button directly, so it keeps its own radius.
          FIELD_RADIUS_CLASSNAME,
          // Icon-only on mobile: the same 36x36 square as `icon-field`, not 36px tall and wider
          size === "field" && hideTextOnMobile && "max-md:size-9 max-md:gap-0 max-md:px-0",
          hideTextOnMobile && MOBILE_SQUARE_CLASSNAMES[size ?? "default"],
          (showBadge || statusDot) && "relative",
          "cursor-pointer",
          "[transition:transform_100ms_ease] active:scale-[0.9]",
          className,
          variantClasses,
          rounded && "rounded-full",
          asChild && isDisabled && "pointer-events-none opacity-50",
        )}
        // <a> has no `disabled`: it is announced with aria-disabled and cannot be clicked (see className)
        disabled={asChild ? undefined : isDisabled}
        aria-disabled={asChild && isDisabled ? true : undefined}
        style={
          isDisabled && tooltip && !noTooltip
            ? { pointerEvents: "auto" }
            : undefined
        }
        {...props}
      >
        {isLoading && <Spinner size="sm" className="mr-2" />}
        {!isLoading && startIcon && (
          <span className={cn("mr-2", hideTextOnMobile && "max-md:mr-0")}>{startIcon}</span>
        )}
        {asChild ? (
          <Slottable>{children}</Slottable>
        ) : hideTextOnMobile ? (
          <span className="max-md:hidden">{children}</span>
        ) : (
          children
        )}
        {!isLoading && endIcon && (
          <span className={cn("ml-2", hideTextOnMobile && "max-md:ml-0")}>{endIcon}</span>
        )}
        {statusDot && (
          <span
            aria-hidden="true"
            data-status-dot={statusDot}
            className={cn(
              "pointer-events-none absolute -right-0.5 -top-0.5 size-2 rounded-full ring-2 ring-background",
              STATUS_DOT_CLASSNAMES[statusDot],
            )}
          />
        )}
        {showBadge && (
          <Badge
            shape="circle"
            size="sm"
            variant="default"
            aria-hidden="true"
            className="absolute -right-1.5 -top-1.5 h-4 w-4 text-[10px]"
          >
            {badge}
          </Badge>
        )}
      </Comp>
    );

    const rendered =
      tooltip && !noTooltip ? (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>{button}</TooltipTrigger>
            <TooltipContent>
              <Text size="inherit" tone="inherit">{tooltip}</Text>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : (
        button
      );

    if (shortcutKey) {
      // Propagate w-full to the wrapper so full-width buttons keep their layout
      const isFullWidth = className?.split(/\s+/).includes("w-full");
      return (
        <div
          className={cn(
            "relative",
            isFullWidth ? "flex w-full" : "inline-flex",
          )}
        >
          {rendered}
          <ShortcutBadge letter={shortcutKey} />
        </div>
      );
    }

    return rendered;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
