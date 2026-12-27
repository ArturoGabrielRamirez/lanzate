"use client"

import { Button as ButtonPart } from "@ui-sdk/react/button"
import { TooltipTrigger } from "@ui-sdk/react/tooltip"

// Import other registry components by exact file, not their folder's index.ts:
// the shadcn CLI rewrites `@/components/ui/tooltip` to `<ui>/tooltip/tooltip`.
import { cn } from "@/features/global/components/floating-toolbar/lib/cn"
import { ButtonSpinner } from "@/features/global/components/floating-toolbar/primitives/button/button-spinner"
import type { ButtonProps } from "@/features/global/components/floating-toolbar/primitives/button/button.types"
import {
  buttonVariants,
  mobileIconBoxClasses,
  mobileSquarePaddingClasses,
  squarePaddingClasses,
  tapClasses,
} from "@/features/global/components/floating-toolbar/primitives/button/button.variants"
import { Tooltip } from "@/features/global/components/floating-toolbar/primitives/tooltip/tooltip"
import { TooltipContent } from "@/features/global/components/floating-toolbar/primitives/tooltip/tooltip-content"

import type { ReactNode } from "react"

export function Button({
  color,
  variant,
  effect,
  padding = "base",
  radius,
  textSize,
  iconSize,
  mobile,
  icon,
  startIcon,
  endIcon,
  iconClassName,
  textClassName,
  isLoading,
  loadingText,
  tooltip,
  tapAnimation = true,
  className,
  children,
  disabled,
  focusableWhenDisabled,
  ...props
}: ButtonProps) {
  const wrapIcon = (node: ReactNode) =>
    node == null ? null : iconClassName ? <span className={iconClassName}>{node}</span> : node

  const label: ReactNode = isLoading && loadingText != null ? loadingText : (children as ReactNode)

  const content = (busy: boolean) => {
    const leading = (node: ReactNode) => wrapIcon(busy ? <ButtonSpinner /> : node)
    // A line-tall box, like a text label's, so icon-only buttons match text buttons of the same padding.
    if (icon != null) return <span className="grid min-h-lh min-w-[1lh] place-items-center">{leading(icon)}</span>
    // Below `sm`, only-icon shows just its icons: give them the icon-only box, so the button is square.
    const side = (node: ReactNode) =>
      mobile === "only-icon" && node != null ? <span className={mobileIconBoxClasses}>{node}</span> : node
    return (
      <>
        {side(leading(startIcon))}
        {mobile === "only-icon" ? (
          label != null && <span className={cn("max-sm:sr-only", textClassName)}>{label}</span>
        ) : textClassName ? (
          <span className={textClassName}>{label}</span>
        ) : (
          label
        )}
        {side(wrapIcon(endIcon))}
      </>
    )
  }

  const buttonEl = (
    <ButtonPart
      data-color={color}
      data-variant={variant}
      data-effect={effect}
      data-padding={padding}
      data-radius={radius}
      data-text-size={textSize}
      data-icon-size={iconSize}
      data-mobile={mobile}
      aria-busy={isLoading || undefined}
      disabled={disabled || isLoading}
      focusableWhenDisabled={focusableWhenDisabled ?? tooltip != null}
      className={cn(
        buttonVariants({ color, variant, effect, padding, radius, textSize, iconSize, mobile }),
        icon != null && squarePaddingClasses[padding],
        icon == null && mobile === "only-icon" && mobileSquarePaddingClasses[padding],
        tapAnimation && tapClasses,
        className
      )}
      {...props}
    >
      {(state) => content(Boolean(isLoading || state.pending))}
    </ButtonPart>
  )

  if (tooltip == null) return buttonEl

  return (
    <Tooltip>
      <TooltipTrigger render={buttonEl} />
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  )
}
